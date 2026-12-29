// Civic Voices — Azure infrastructure (resource-group scope).
//   az deployment group create -g rg-civic-voices -f infra/main.bicep -p @<params.json>
// Secrets are passed as secure parameters and stored only as Container App secrets.

@description('Azure region for all resources.')
param location string = resourceGroup().location

@description('Region for the app, its environment and the database (keep them together for low latency).')
param appLocation string = location

@description('Short name used to build resource names.')
param appName string = 'civic-voices'

@description('Container image to run. Defaults to a placeholder until CI publishes the app image.')
param image string = 'mcr.microsoft.com/k8se/quickstart:latest'

@description('Port the container listens on (3000 for the Next.js app, 80 for the placeholder).')
param targetPort int = 80

@description('Enable HTTP health probes (only once the real app image is deployed).')
param enableProbes bool = false

@description('PostgreSQL administrator login.')
param pgAdminLogin string = 'civicadmin'

@secure()
@description('PostgreSQL administrator password.')
param pgAdminPassword string

@secure()
@description('Better Auth secret (32+ random bytes, hex).')
param authSecret string

@secure()
@description('Password for the bootstrap admin account (created on first start if no admin exists).')
param seedAdminPassword string

@secure()
@description('SHA-256 (hex) of the AI dev assistant API token. Empty disables /api/agent/** (it answers 404).')
param agentApiTokenSha256 string = ''

@description('Room of the weekly meeting, shown to members only. Keep it out of the public repository.')
param meetingRoom string = ''

@description('Minimum replicas (0 = scale to zero, cheaper but cold starts).')
param minReplicas int = 1

@description('Availability zone for PostgreSQL ("" lets Azure choose).')
param pgZone string = ''

@description('PostgreSQL compute SKU (Burstable tier).')
param pgSku string = 'Standard_B1ms'

var suffix = uniqueString(resourceGroup().id)
var pgServerName = 'psql-${appName}-${appLocation}-${suffix}'
var acrName = toLower('acrcivic${suffix}')
var dbName = 'civic_voices'
var containerAppName = 'ca-${appName}'

resource logs 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: 'log-${appName}'
  location: location
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
  }
}

resource acr 'Microsoft.ContainerRegistry/registries@2023-07-01' = {
  name: acrName
  location: location
  sku: { name: 'Basic' }
  properties: {
    adminUserEnabled: false
  }
}

resource pg 'Microsoft.DBforPostgreSQL/flexibleServers@2024-08-01' = {
  name: pgServerName
  location: appLocation
  sku: {
    name: pgSku
    tier: 'Burstable'
  }
  properties: {
    version: '17'
    availabilityZone: empty(pgZone) ? null : pgZone
    administratorLogin: pgAdminLogin
    administratorLoginPassword: pgAdminPassword
    storage: {
      storageSizeGB: 32
      autoGrow: 'Disabled'
    }
    backup: {
      backupRetentionDays: 7
      geoRedundantBackup: 'Disabled'
    }
    highAvailability: { mode: 'Disabled' }
    network: { publicNetworkAccess: 'Enabled' }
    authConfig: {
      activeDirectoryAuth: 'Disabled'
      passwordAuth: 'Enabled'
    }
  }
}

resource pgDb 'Microsoft.DBforPostgreSQL/flexibleServers/databases@2024-08-01' = {
  parent: pg
  name: dbName
  properties: {
    charset: 'UTF8'
    collation: 'en_US.utf8'
  }
}

// Allows connections from Azure services (the Container App). Password + TLS required.
resource pgFirewallAzure 'Microsoft.DBforPostgreSQL/flexibleServers/firewallRules@2024-08-01' = {
  parent: pg
  name: 'AllowAzureServices'
  properties: {
    startIpAddress: '0.0.0.0'
    endIpAddress: '0.0.0.0'
  }
}

resource env 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: 'cae-${appName}-${appLocation}'
  location: appLocation
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logs.properties.customerId
        sharedKey: logs.listKeys().primarySharedKey
      }
    }
  }
}

var siteUrl = 'https://${containerAppName}.${env.properties.defaultDomain}'
var databaseUrl = 'postgres://${pgAdminLogin}:${uriComponent(pgAdminPassword)}@${pg.properties.fullyQualifiedDomainName}:5432/${dbName}?sslmode=verify-full'

// User-assigned identity gets AcrPull BEFORE the app exists (a system identity can't, which makes the first revision fail).
resource pullIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-${appName}-acrpull'
  location: appLocation
}

var acrPullRoleId = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '7f951dda-4ed3-4680-a7ca-43fe172d538d')
resource pullIdentityAcrPull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(acr.id, pullIdentity.id, acrPullRoleId)
  scope: acr
  properties: {
    roleDefinitionId: acrPullRoleId
    principalId: pullIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

resource app 'Microsoft.App/containerApps@2024-03-01' = {
  name: containerAppName
  location: appLocation
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: { '${pullIdentity.id}': {} }
  }
  dependsOn: [pullIdentityAcrPull]
  properties: {
    managedEnvironmentId: env.id
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: targetPort
        transport: 'auto'
        allowInsecure: false
      }
      registries: [
        {
          server: acr.properties.loginServer
          identity: pullIdentity.id
        }
      ]
      secrets: concat([
        { name: 'database-url', value: databaseUrl }
        { name: 'better-auth-secret', value: authSecret }
        { name: 'seed-admin-password', value: seedAdminPassword }
      ], empty(agentApiTokenSha256) ? [] : [
        { name: 'agent-api-token-sha256', value: agentApiTokenSha256 }
      ])
    }
    template: {
      containers: [
        {
          name: 'web'
          image: image
          resources: {
            cpu: json('0.5')
            memory: '1Gi'
          }
          env: concat([
            { name: 'NODE_ENV', value: 'production' }
            { name: 'PORT', value: string(targetPort) }
            { name: 'HOSTNAME', value: '0.0.0.0' }
            { name: 'DATABASE_URL', secretRef: 'database-url' }
            { name: 'BETTER_AUTH_SECRET', secretRef: 'better-auth-secret' }
            { name: 'BETTER_AUTH_URL', value: siteUrl }
            { name: 'SITE_URL', value: siteUrl }
            { name: 'NEXT_PUBLIC_SITE_URL', value: siteUrl }
            { name: 'SEED_ADMIN_USERNAME', value: 'admin' }
            { name: 'SEED_ADMIN_PASSWORD', secretRef: 'seed-admin-password' }
            { name: 'RUN_MIGRATIONS', value: 'true' }
            { name: 'RUN_SEED', value: 'true' }
          ], empty(agentApiTokenSha256) ? [] : [
            { name: 'AGENT_API_TOKEN_SHA256', secretRef: 'agent-api-token-sha256' }
          ], empty(meetingRoom) ? [] : [
            { name: 'CLUB_MEETING_ROOM', value: meetingRoom }
          ])
          probes: enableProbes
            ? [
                {
                  type: 'Startup'
                  httpGet: { path: '/api/health', port: targetPort }
                  initialDelaySeconds: 5
                  periodSeconds: 5
                  timeoutSeconds: 5
                  failureThreshold: 36
                }
                {
                  // No database check: a database blip must not restart the app.
                  type: 'Liveness'
                  httpGet: { path: '/api/health/live', port: targetPort }
                  periodSeconds: 30
                  timeoutSeconds: 5
                  failureThreshold: 3
                }
                {
                  type: 'Readiness'
                  httpGet: { path: '/api/health', port: targetPort }
                  periodSeconds: 10
                  timeoutSeconds: 5
                  failureThreshold: 3
                }
              ]
            : []
        }
      ]
      scale: {
        minReplicas: minReplicas
        maxReplicas: 2
        rules: [
          {
            name: 'http'
            http: { metadata: { concurrentRequests: '50' } }
          }
        ]
      }
    }
  }
}

output siteUrl string = siteUrl
output containerAppName string = app.name
output acrName string = acr.name
output acrLoginServer string = acr.properties.loginServer
output pgHost string = pg.properties.fullyQualifiedDomainName
