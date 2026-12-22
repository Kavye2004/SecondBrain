import { AccountPage, type PageProps } from "../account-page";

export const metadata = { title: "Reset password · SecondBrain" };

export default function Page(props: PageProps) {
  return <AccountPage mode="reset" {...props} />;
}
