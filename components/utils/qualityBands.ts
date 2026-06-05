export const qualityBands = [
  { key: 'excellent', min: 90, color: '#065f46', label: 'Excellent' },
  { key: 'very_good', min: 75, color: '#059669', label: 'Very good' },
  { key: 'good', min: 60, color: '#10b981', label: 'Good' },
  { key: 'satisfactory', min: 45, color: '#f59e0b', label: 'Satisfactory' },
  { key: 'needs_improvement', min: 25, color: '#f97316', label: 'Needs improvement' },
  { key: 'poor', min: 0, color: '#ef4444', label: 'Poor' },
]

export function bandForValue(v:number){
  for(const b of qualityBands){
    if(v >= b.min) return b
  }
  return qualityBands[qualityBands.length-1]
}
