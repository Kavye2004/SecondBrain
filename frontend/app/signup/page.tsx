import { AccountPage, type PageProps } from "../account-page";

export const metadata = { title: "Create account · SecondBrain" };

export default function Page(props: PageProps) {
  return <AccountPage mode="signup" {...props} />;
}
