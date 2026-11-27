import {
  Component,
  ElementRef,
  effect,
  input,
  viewChild,
  OnDestroy,
} from "@angular/core";
import type { ECharts, EChartsOption } from "echarts";
@Component({
  selector: "app-chart",
  standalone: true,
  template: `<div
    #host
    class="chart"
    role="img"
    [attr.aria-label]="label()"
  ></div>`,
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
      }
      .chart {
        width: 100%;
        height: 245px;
      }
    `,
  ],
})
export class Chart implements OnDestroy {
  options = input.required<EChartsOption>();
  label = input.required<string>();
  host = viewChild<ElementRef<HTMLDivElement>>("host");
  private chart?: ECharts;
  private observer?: ResizeObserver;
  private disposed = false;
  constructor() {
    effect(() => {
      const host = this.host();
      const options = this.options();
      if (host) void this.draw(host.nativeElement, options);
    });
  }
  private async draw(host: HTMLDivElement, options: EChartsOption) {
    if (!this.chart) {
      const echarts = await import("echarts");
      if (this.disposed) return;
      if (!this.chart) {
        this.chart = echarts.init(host, undefined, { renderer: "svg" });
        this.observer = new ResizeObserver(() => this.chart?.resize());
        this.observer.observe(host);
      }
    }
    this.chart.setOption(options, true);
  }
  ngOnDestroy() {
    this.disposed = true;
    this.observer?.disconnect();
    this.chart?.dispose();
  }
}
