import { AccountPage, type PageProps } from "../account-page";

export const metadata = { title: "Finish profile · SecondBrain" };

export default function Page(props: PageProps) {
  return <AccountPage mode="complete" {...props} />;
}
