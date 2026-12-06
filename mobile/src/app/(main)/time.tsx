import { Time } from "../../ui/screens";
import { useScreen } from "../../ui/navigation";
export default function Route() {
  return <Time {...useScreen()} />;
}
