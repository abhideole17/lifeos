import type { EChartsOption } from "echarts";
import { Summary } from "../core/models";
export function timeChart(summary: Summary | null): EChartsOption {
  return {
    animationDuration: 400,
    aria: { enabled: true },
    tooltip: {
      renderMode: "richText",
      trigger: "axis",
      valueFormatter: (v) => `${(Number(v) / 3600).toFixed(1)} hours`,
    },
    grid: { left: 35, right: 10, top: 20, bottom: 30 },
    xAxis: {
      type: "category",
      data: summary?.dailyTime.map((d) =>
        new Date(d.day + "T12:00:00").toLocaleDateString("en", {
          month: "short",
          day: "numeric",
        }),
      ),
      axisTick: { show: false },
      axisLine: { show: false },
      axisLabel: { color: "#92919e", fontSize: 11, interval: "auto" },
    },
    yAxis: {
      type: "value",
      axisLabel: {
        color: "#92919e",
        formatter: (v) => `${(Number(v) / 3600).toFixed(0)}h`,
      },
      splitLine: { lineStyle: { color: "#99999920", type: "dashed" } },
    },
    series: [
      {
        name: "Tracked time",
        type: "bar",
        data: summary?.dailyTime.map((d) => d.seconds),
        barMaxWidth: 25,
        itemStyle: { color: "#8974e9", borderRadius: [5, 5, 0, 0] },
        emphasis: { itemStyle: { color: "#6248cf" } },
      },
    ],
  };
}
export function spendingChart(summary: Summary | null): EChartsOption {
  return {
    aria: { enabled: true },
    tooltip: {
      renderMode: "richText",
      trigger: "item",
      formatter: "{b}: {d}%",
    },
    series: [
      {
        type: "pie",
        radius: ["61%", "82%"],
        center: ["50%", "50%"],
        padAngle: 3,
        itemStyle: { borderRadius: 5 },
        label: { show: false },
        emphasis: { scaleSize: 4 },
        data: summary?.spendingCategories.map((c) => ({
          name: c.name,
          value: Number(c.amount),
          itemStyle: { color: c.color },
        })),
      },
    ],
  };
}
export function financeChart(summary: Summary | null): EChartsOption {
  return {
    aria: { enabled: true },
    tooltip: { renderMode: "richText", trigger: "axis" },
    legend: {
      data: ["Income", "Expenses"],
      bottom: 0,
      textStyle: { color: "#92919e" },
      icon: "circle",
    },
    grid: { left: 55, right: 10, top: 20, bottom: 55 },
    xAxis: {
      type: "category",
      data: summary?.dailyFinance.map((d) =>
        new Date(d.date + "T12:00:00").toLocaleDateString("en", {
          month: "short",
          day: "numeric",
        }),
      ),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: "#92919e" },
    },
    yAxis: {
      type: "value",
      axisLabel: { color: "#92919e" },
      splitLine: { lineStyle: { color: "#99999920", type: "dashed" } },
    },
    series: [
      {
        name: "Income",
        type: "line",
        smooth: true,
        symbolSize: 5,
        data: summary?.dailyFinance.map((d) => Number(d.income)),
        lineStyle: { width: 3, color: "#37a586" },
        itemStyle: { color: "#37a586" },
        areaStyle: { color: "#37a5860d" },
      },
      {
        name: "Expenses",
        type: "line",
        smooth: true,
        symbolSize: 5,
        data: summary?.dailyFinance.map((d) => Number(d.expenses)),
        lineStyle: { width: 3, color: "#8974e9" },
        itemStyle: { color: "#8974e9" },
        areaStyle: { color: "#8974e90d" },
      },
    ],
  };
}
