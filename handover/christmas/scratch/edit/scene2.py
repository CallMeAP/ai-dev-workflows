p='/home/alex/.claude/mods/christmas-lights/hooks/night-scene.ts'
s=open(p).read()
def rep(a,b):
    global s
    assert s.count(a)==1,(a,s.count(a)); s=s.replace(a,b)
rep("""// Everything that does not change with the context fill, drawn once.
const SCENE = (() => {""","""// Everything that does not change with the context fill, drawn once: the
// scene behind, and the pieces in front, each with the height its feet stand at.
const SCENE = (() => {""")
rep("""  return [
    '<rect width="1600" height="900" fill="url(#sky)"/>',""","""  const behind = [
    '<rect width="1600" height="900" fill="url(#sky)"/>',""")
rep("""    lamp(808, 640, 64),
    lamp(1252, 640, 64),
    `<g transform="translate(880 744) scale(1.3)"><g class="walk">${childWithSled()}</g></g>`,
    '<g transform="translate(935 742) scale(1.3)"><g class="walk" style="animation-delay:-0.6s">' + dog() + '</g></g>',
    ...chalets.map((c, i) => smoke(c.smokeAt[0], c.smokeAt[1], 300 - i * 50, 5, -i * 4)),
    bareTree(1545, 880),
    TREE,
    lamp(530, 706, 92),
    '<g transform="translate(560 708) scale(1.1)">' + couple() + '</g>',
    fence(380, 590, 790),
    SNOWMAN,
    `<g transform="translate(269 167) scale(0.8)">${CABIN}</g>`,
    smoke(1415, 640, 360, 7, -2),
  ].join('')
})()""","""    // The bridge lamps stand on the parapet.
    lamp(808, 592, 48),
    lamp(1252, 592, 48),
    ...chalets.map((c, i) => smoke(c.smokeAt[0], c.smokeAt[1], 300 - i * 50, 5, -i * 4)),
  ].join('')

  const inFront: (readonly [number, string])[] = [
    [748, `<g transform="translate(950 744) scale(1.6)"><g class="walk">${childWithSled()}</g></g>`],
    [748, '<g transform="translate(1018 742) scale(1.6)"><g class="walk" style="animation-delay:-0.6s">' + dog() + '</g></g>'],
    [830, bareTree(1545, 880)],
    [800, TREE],
    [708, lamp(530, 706, 92) + '<g transform="translate(560 708) scale(1.1)">' + couple() + '</g>'],
    [790, fence(380, 590, 790)],
    [830, SNOWMAN],
    [830, `<g transform="translate(269 167) scale(0.8)">${CABIN}</g>` + smoke(1391, 640, 360, 7, -2)],
  ]

  return { behind, inFront }
})()""")
rep("""    SCENE,
    // Snow on the ground, over the feet of everything, then snow in the air.""","""    SCENE.behind,
    // What stands in front rises with the snow, so deep snow never buries it.
    ...SCENE.inFront.map(([feet, piece]) => (top < feet ? `<g transform="translate(0 ${n1(top - feet)})">${piece}</g>` : piece)),
    // Snow on the ground, over the feet of everything, then snow in the air.""")
rep("""'@keyframes walk{0%,100%{transform:translateX(0) scaleX(1)}46%{transform:translateX(190px) scaleX(1)}50%{transform:translateX(190px) scaleX(-1)}96%{transform:translateX(0) scaleX(-1)}}',""","""'@keyframes walk{0%,100%{transform:translateX(0) scaleX(1)}46%{transform:translateX(90px) scaleX(1)}50%{transform:translateX(90px) scaleX(-1)}96%{transform:translateX(0) scaleX(-1)}}',""")
open(p,'w').write(s)
print('ok')
