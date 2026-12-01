import { VolumetricRiskDial3D } from '../spatial/VolumetricRiskDial3D.tsx'

interface RiskGaugeChartProps {
  score: number // 0..1
  threshold: number // 0.35
  scoreValueId?: string
}

export function RiskGaugeChart({
  score,
  threshold,
  scoreValueId,
}: RiskGaugeChartProps) {
  return (
    <VolumetricRiskDial3D
      score={score}
      threshold={threshold}
      scoreValueId={scoreValueId}
    />
  )
}
