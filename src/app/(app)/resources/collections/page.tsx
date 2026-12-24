import { redirect } from "next/navigation";

/** Every published collection is listed on the library page. */
export default function Page() {
  redirect("/resources#collections");
}
