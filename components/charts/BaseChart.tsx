'use client'

import { useEffect, useRef } from 'react'
import * as echarts from 'echarts/core'
import { BarChart, FunnelChart as EchartsFunnelChart, LineChart } from 'echarts/charts'
import {
  AxisPointerComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TooltipComponent,
} from 'echarts/components'
import { LabelLayout } from 'echarts/features'
import { SVGRenderer } from 'echarts/renderers'
import type { ECharts, EChartsOption } from 'echarts'
import { cn } from '@/lib/utils'
import { mergeChartOptions } from './chartTheme'
import type { BaseChartProps } from './types'

// Tree-shaken ECharts: register only what our charts use instead of the
// full `echarts` bundle. Series in use: bar, line (SimpleChart, MixedChart,
// OverviewChart, agent-chat renderables) and funnel (FunnelChart). Adding a
// new series type or option component (dataZoom, markArea, title, …)
// means registering it here too, or ECharts silently skips it.
echarts.use([
  BarChart,
  LineChart,
  EchartsFunnelChart,
  GridComponent,
  TooltipComponent,
  AxisPointerComponent,
  LegendComponent,
  MarkLineComponent,
  LabelLayout,
  SVGRenderer,
])

export function BaseChart({
  option,
  className,
  crossAxisPointer = false,
  onEvents,
}: BaseChartProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<ECharts | null>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const chart = echarts.init(el, undefined, { renderer: 'svg' })
    chartRef.current = chart

    const observer = new ResizeObserver(() => {
      if (!chart.isDisposed()) chart.resize()
    })
    observer.observe(el)

    return () => {
      observer.disconnect()
      chart.dispose()
      chartRef.current = null
    }
  }, [])

  useEffect(() => {
    const chart = chartRef.current
    if (!chart || chart.isDisposed()) return
    chart.setOption(mergeChartOptions(option, { crossAxisPointer }), { notMerge: true })
  }, [option, crossAxisPointer])

  useEffect(() => {
    const chart = chartRef.current
    if (!chart || !onEvents) return

    const entries = Object.entries(onEvents)
    for (const [event, handler] of entries) {
      chart.on(event, handler as (...args: unknown[]) => void)
    }
    return () => {
      // On unmount React runs the init effect's cleanup (dispose) before
      // this one, so the chart may already be gone — and ECharts warns on
      // every call to a disposed instance.
      if (chart.isDisposed()) return
      for (const [event, handler] of entries) {
        chart.off(event, handler as (...args: unknown[]) => void)
      }
    }
  }, [onEvents])

  return (
    <div ref={containerRef} className={cn('h-full w-full min-h-0 min-w-0', className)} />
  )
}

export type { ECharts, EChartsOption }
