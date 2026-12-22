import { AccountPage, type PageProps } from "../account-page";

export const metadata = { title: "Resend code · SecondBrain" };

export default function Page(props: PageProps) {
  return <AccountPage mode="resend" {...props} />;
}
