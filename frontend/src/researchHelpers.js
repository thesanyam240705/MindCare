export function formatPct(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) return '—'
  return `${(value * 100).toFixed(2)}%`
}

export function buildConfusionMatrixCells(confusionMatrix) {
  const labels = confusionMatrix?.labels || []
  const matrix = confusionMatrix?.matrix || []
  if (labels.length === 0 || matrix.length !== labels.length) return []

  return matrix.map((row, rowIdx) => {
    const rowSum = row.reduce((acc, val) => acc + Number(val || 0), 0)
    return {
      actualLabel: labels[rowIdx],
      rowTotal: rowSum,
      cells: row.map((count, colIdx) => ({
        predictedLabel: labels[colIdx],
        count: Number(count || 0),
        rowPct: rowSum > 0 ? Math.round((Number(count || 0) / rowSum) * 1000) / 10 : 0,
        isDiagonal: rowIdx === colIdx,
      })),
    }
  })
}
