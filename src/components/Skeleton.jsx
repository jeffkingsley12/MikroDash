export function SkeletonCard({ count = 1 }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="skeleton"
          style={{
            height: 120,
            borderRadius: 16,
            marginBottom: '1rem',
          }}
        />
      ))}
    </>
  )
}

export function SkeletonTable({ rows = 5, cols = 4 }) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            {Array.from({ length: cols }).map((_, i) => (
              <th key={i} style={{ padding: '0 1rem 10px' }}>
                <div className="skeleton" style={{ height: 12, width: '60%', borderRadius: 4 }} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }).map((_, rowIdx) => (
            <tr key={rowIdx}>
              {Array.from({ length: cols }).map((_, colIdx) => (
                <td key={colIdx} style={{ padding: '1rem' }}>
                  <div
                    className="skeleton"
                    style={{
                      height: 14,
                      width: colIdx === 0 ? '80%' : colIdx === cols - 1 ? '40%' : '60%',
                      borderRadius: 4,
                    }}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function SkeletonText({ lines = 3, width = '100%' }) {
  return (
    <div style={{ width }}>
      {Array.from({ length: lines }).map((_, i) => (
        <div
          key={i}
          className="skeleton"
          style={{
            height: 14,
            width: i === lines - 1 ? '60%' : '100%',
            borderRadius: 4,
            marginBottom: i < lines - 1 ? '0.5rem' : 0,
          }}
        />
      ))}
    </div>
  )
}

export function SkeletonStat({ count = 4 }) {
  return (
    <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', marginBottom: '2rem' }}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="skeleton"
          style={{
            flex: 1,
            minWidth: 200,
            height: 100,
            borderRadius: 16,
          }}
        />
      ))}
    </div>
  )
}
