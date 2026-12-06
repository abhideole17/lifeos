import { Plan } from "../../ui/screens";
import { useScreen } from "../../ui/navigation";
export default function Route() {
  return <Plan {...useScreen()} />;
}
