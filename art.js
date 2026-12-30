(() => {
  const canvas = document.querySelector('canvas.chip')
  const {sin, cos, PI} = Math
  const ink = '#bc4319'
  const light = '#ffdfc9'
  const shade = '#ff9e64'

  // Build a tube around a trefoil using a local frame along the curve.
  function trefoil() {
    function center(t) {
      const x = sin(t) + 2 * sin(2 * t)
      const y = cos(t) - 2 * cos(2 * t)
      return [x * .92 - y * .39, x * .39 + y * .92, -sin(3 * t)]
    }
    const cross = ([a, b, c], [d, e, f]) => [b*f - c*e, c*d - a*f, a*e - b*d]
    const unit = v => v.map(x => x / Math.hypot(...v))
    return Array.from({length: 151}, (_, i) => {
      const t = i * 2 * PI / 150
      const point = center(t)
      const tangent = unit(center(t + .001).map((x, k) => x - point[k]))
      const normal = unit(cross(tangent, [0, 0, 1]))
      const side = cross(tangent, normal)
      return Array.from({length: 33}, (_, j) => {
        const angle = j * PI / 16
        const [x, y, z] = point.map((v, k) => v + .56 * (normal[k] * cos(angle) + side[k] * sin(angle)))
        return [x, y * .74 - z * .45, z * .74 + y * .45]
      })
    })
  }

  function waveform() {
    return Array.from({length: 25}, (_, i) => {
      const depth = i / 6 - 2
      return Array.from({length: 97}, (_, j) => {
        const x = (j - 48) / 12
        const amplitude = 1.65 * cos(x * PI / 8) ** 2
        const y = amplitude * (sin(4 * x + depth) + .24 * sin(8 * x - depth))
        return [x - .46 * depth, y + depth * .41, depth]
      })
    })
  }

  function mesh(ctx, width, height, rows) {
    const faces = []
    for (let i = 1; i < rows.length; i++) {
      const prev = rows[i - 1]
      const row = rows[i]
      for (let j = 1; j < row.length; j++) {
        const quad = [prev[j - 1], prev[j], row[j], row[j - 1]]
        faces.push({quad, depth: quad.reduce((sum, point) => sum + point[2], 0) / 4})
      }
    }
    const points = rows.flat()
    const bounds = [0, 1].map(k => points.map(p => p[k]))
    const [dx, dy] = bounds.map(v => (Math.min(...v) + Math.max(...v)) / 2)
    const [w, h] = bounds.map(v => Math.max(...v) - Math.min(...v))
    const scale = Math.min(width * .86 / w, height * .86 / h)
    ctx.lineWidth = .78
    for (const {quad, depth} of faces.sort((a, b) => a.depth - b.depth)) {
      ctx.beginPath()
      for (const [x, y] of quad) ctx.lineTo((x - dx) * scale, (y - dy) * scale)
      ctx.closePath()
      ctx.fillStyle = 'hsl(22 100% ' + (84 + depth * 5) + '%)'
      ctx.fill()
      ctx.stroke()
    }
  }

  function disc(ctx, x, y, radius, color) {
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, PI * 2)
    ctx.fillStyle = color
    ctx.fill()
    ctx.stroke()
  }

  function chip(ctx) {
    // Project the circuit traces and each layer onto the same isometric plane.
    ctx.transform(1, .55, -1, .55, 0, 0)
    for (let side = 0; side < 4; side++) {
      for (let x = -60; x <= 60; x += 10) {
        const end = x % 20 ? 132 : 154
        ctx.beginPath()
        ctx.moveTo(x, 60)
        ctx.lineTo(x, 92)
        ctx.lineTo(x * 1.32, 112)
        ctx.lineTo(x * 1.32, end)
        ctx.stroke()
        disc(ctx, x * 1.32, end, 2.7, light)
      }
      ctx.rotate(PI / 2)
    }
    for (const size of [84, 67, 52]) {
      for (let layer = 0; layer < 4; layer++) {
        ctx.translate(-2, -2)
        ctx.fillStyle = layer === 3 ? light : shade
        ctx.fillRect(-size, -size, size * 2, size * 2)
        ctx.strokeRect(-size, -size, size * 2, size * 2)
      }
    }
    for (let x = -44; x < 44; x += 11) {
      for (let y = -44; y < 44; y += 11) {
        ctx.fillStyle = (x < 0) === (y < 0) ? shade : '#ffc196'
        ctx.fillRect(x, y, 9, 9)
        ctx.strokeRect(x, y, 9, 9)
      }
    }
  }

  function arm(ctx) {
    const joints = [[-90, 80], [-32, -94], [97, -32]]
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(-161, 121)
    ctx.lineTo(160, 121)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(69, 66)
    ctx.lineTo(69, 37)
    ctx.lineTo(125, 37)
    ctx.lineTo(125, 66)
    ctx.moveTo(97, 37)
    ctx.lineTo(97, -32)
    for (const [width, color] of [[14, ink], [10, shade]]) {
      ctx.lineWidth = width
      ctx.strokeStyle = color
      ctx.stroke()
    }
    ctx.beginPath()
    for (const [x, y] of joints) ctx.lineTo(x, y)
    for (const [width, color] of [[47, ink], [43, shade], [31, light], [2, ink]]) {
      ctx.lineWidth = width
      ctx.strokeStyle = color
      ctx.stroke()
    }
    for (const [x, y] of joints) {
      disc(ctx, x + 6, y, 31, shade)
      disc(ctx, x, y, 31, light)
      disc(ctx, x, y, 21, shade)
      disc(ctx, x, y, 9, light)
    }
    for (const [x, y, w, h] of [[-147, 106, 114, 14], [-139, 97, 98, 9], [76, 78, 42, 42]]) {
      ctx.fillStyle = shade
      ctx.fillRect(x, y, w, h)
      ctx.strokeRect(x, y, w, h)
    }
  }

  new ResizeObserver(() => {
    const {clientWidth: width, clientHeight: height} = canvas
    if (!width || !height) return
    canvas.width = width * 2
    canvas.height = height * 2
    const ctx = canvas.getContext('2d')
    ctx.scale(2, 2)
    ctx.translate(width * .51, height * .52)
    ctx.strokeStyle = ink
    const {community} = document.documentElement.dataset
    if (community === 'infra' || community === 'robotics') {
      const scale = community === 'infra'
        ? Math.min(width / 510, height / 305)
        : Math.min(width / 390, height / 290)
      ctx.scale(scale, scale)
      ctx.lineWidth = 1.4
      if (community === 'infra') chip(ctx)
      else arm(ctx)
    } else {
      mesh(ctx, width, height, community === 'music' ? waveform() : trefoil())
    }
  }).observe(canvas)
})()
