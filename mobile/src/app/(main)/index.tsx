import { Home } from "../../ui/screens";
import { useScreen } from "../../ui/navigation";
export default function Route() {
  return <Home {...useScreen()} />;
}
