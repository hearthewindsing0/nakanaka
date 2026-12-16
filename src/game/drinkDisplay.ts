/** One backlit drinks case for the street atlas, look samples and alley close-up. */
export function paintDrinks(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, variant = 0) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 256, size / 256)
  const labels = ['#d62d35', '#328463', '#4593d5', '#f39a2a', '#294387', '#6a3928', '#cadd57']
  const rect = (x: number, y: number, w: number, h: number, color: string, r = 0) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fill()
  }
  rect(0, 0, 256, 256, '#344057')
  for (let row = 0; row < 3; row++) {
    const top = 4 + row * 83
    rect(4, top, 248, 79, '#ecfaff')
    rect(4, top, 248, 7, '#b3d3e3')
    rect(4, top + 53, 248, 11, row === 2 ? '#db4843' : '#1264be')
    rect(4, top + 64, 248, 15, '#263448')
    for (let i = 0; i < 10; i++) {
      const x = 9 + i * 24.4
      const color = labels[(Math.floor(i * 0.8) + row * 3 + variant) % labels.length]
      const can = (i + row + variant) % 5 < 2
      const y = top + (can ? 19 : 13)
      if (!can) rect(x + 5, y - 6, 9, 8, color, 2)
      rect(x, y, 18, top + 51 - y, can ? '#c4d5dc' : '#95c1d5', can ? 2 : 6)
      rect(x, y + 4, 18, 24, color, 2)
      rect(x + 3, y + 11, 12, 6, '#fff2d6', 2)
      rect(x + 2, y + 2, 3, 28, '#ffffff66', 1)
      ctx.fillStyle = '#fff'
      ctx.font = 'bold 9px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(row === 2 ? '140' : '160', x + 9, top + 59)
      rect(x, top + 68, 18, 7, row === 2 ? '#ffa472' : '#5cd4ff', 4)
    }
  }
  ctx.restore()
}
