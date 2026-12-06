import { Insights } from "../../ui/screens";
import { useScreen } from "../../ui/navigation";
export default function Route() {
  return <Insights {...useScreen()} />;
}
