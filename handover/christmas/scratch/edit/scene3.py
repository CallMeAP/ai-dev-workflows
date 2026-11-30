p='/home/alex/.claude/mods/christmas-lights/hooks/night-scene.ts'
s=open(p).read()
def rep(a,b):
    global s
    assert s.count(a)==1,(a,s.count(a)); s=s.replace(a,b)
rep("""  const back = chalet(1130, MID_HILL.y(1160) - 10, 60, 34, false)
  const far = [[120, 0.9], [205, 0.7], [380, 1], [1460, 0.8]] as const""","""  // Far chalets on the far hill; the one above the bridge sits well behind it.
  const far = [[120, 0.9], [205, 0.7], [380, 1], [1460, 0.8], [1000, 1.2]] as const""")
rep("""    pines(31, FAR_HILL.y, 40, 0.55, [[1320, 1450]]),""","""    pines(31, FAR_HILL.y, 40, 0.55, [[1320, 1450], [975, 1025]]),""")
rep("""    smoke(far[3][0] + 6, FAR_HILL.y(far[3][0]) - 18, 100, 2.5, -9),""","""    smoke(far[3][0] + 6, FAR_HILL.y(far[3][0]) - 18, 100, 2.5, -9),
    smoke(far[4][0] + 10, FAR_HILL.y(far[4][0]) - 28, 160, 3.5, -6),""")
rep("""    back.drawing,
    smoke(back.smokeAt[0], back.smokeAt[1], 220, 4, -6),
""","")
rep("""    ...chalets.map((c, i) => smoke(c.smokeAt[0], c.smokeAt[1], 300 - i * 50, 5, -i * 4)),
  ].join('')""","""    ...chalets.map((c, i) => smoke(c.smokeAt[0], c.smokeAt[1], 300 - i * 50, 5, -i * 4)),
    // The fence stays put: deep snow buries it.
    fence(380, 590, 790),
  ].join('')""")
rep("""    [790, fence(380, 590, 790)],
""","")
open(p,'w').write(s)
print('ok')
