import { AccountPage, type PageProps } from "../account-page";

export const metadata = { title: "Sign in · SecondBrain" };

export default function Page(props: PageProps) {
  return <AccountPage mode="login" {...props} />;
}
