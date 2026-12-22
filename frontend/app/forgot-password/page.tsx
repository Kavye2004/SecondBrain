import { AccountPage, type PageProps } from "../account-page";

export const metadata = { title: "Forgot password · SecondBrain" };

export default function Page(props: PageProps) {
  return <AccountPage mode="forgot" {...props} />;
}
