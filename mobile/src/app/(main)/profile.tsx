import { Profile } from "../../ui/Profile";
import { useScreen } from "../../ui/navigation";
export default function Route() {
  return <Profile {...useScreen()} />;
}
