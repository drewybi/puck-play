/* Puck Play — supplied systems. Coordinates are NHL feet: x across the 85-foot width, y down the sheet from the top end boards. Zone views run to centre ice (y = 100). */
(function () {
  "use strict";
  const PP = (window.PP = window.PP || {});
  const O = (id, x, y) => ({ id, team: "O", label: id, x, y });
  const X = (id, x, y) => ({ id, team: "X", label: id === "XG" ? "XG" : id, x, y });
  const mv = (p, x, y, type, via) => ({ p, to: [x, y], type: type || "skate", via: via || undefined });
  const pass = (from, to, early) => ({ kind: "pass", from, to, early: !!early });
  const shot = (from, x, y) => ({ kind: "shot", from, to: [x, y] });
  const dump = (from, x, y, via) => ({ kind: "dump", from, to: [x, y], via: via || undefined });

  PP.CATS = {
    breakout: "Breakout",
    forecheck: "Forecheck",
    offense: "Offence",
    powerplay: "Power play",
    penaltykill: "Penalty kill",
    faceoff: "Faceoff",
    defense: "Defence",
    custom: "My play"
  };
  PP.ZONES = { oz: "Offensive zone", dz: "Defensive zone", full: "Full ice" };

  PP.PLAYS = [
    {
      id: "d-to-d-reverse",
      name: "D-to-D Reverse Breakout",
      category: "breakout",
      zone: "dz",
      level: "All levels",
      tags: ["breakout", "reverse", "d to d", "outlet", "weak side"],
      summary: "Retrieve on the strong side, sell up the wall, then reverse behind the net for a D-to-D pass and a weak-side exit.",
      players: [
        O("G", 42.5, 13.6), O("LD", 28, 8), O("RD", 60, 18), O("C", 44, 36), O("LW", 16, 44), O("RW", 72, 42),
        X("X1", 36, 26), X("X2", 22, 40), X("X3", 66, 38), X("X4", 44, 60)
      ],
      puck: "LD",
      props: [],
      frames: [
        { note: "LD sells the strong side, then carries behind the net away from the first forechecker. RD slides off the weak-side post so the pass has a lane.", moves: [mv("LD", 56, 6, "carry", [42.5, 3.2]), mv("RD", 68, 16), mv("RW", 76, 32)], puckPlay: null },
        { note: "D-to-D pass. The forechecker is on the wrong side of the net. Centre releases up the middle once the pass is on the tape.", moves: [mv("C", 52, 48), mv("LW", 18, 74)], puckPlay: pass("LD", "RD") },
        { note: "RD hits the weak-side wing on the wall. The strong-side wing is the stretch look if that wall is jumped.", moves: [mv("LD", 46, 26)], puckPlay: pass("RD", "RW") },
        { note: "RW wheels up the wall and out over the blue line. The first pass up ice goes to space, not into skates.", moves: [mv("RW", 74, 88, "carry", [80, 56]), mv("C", 48, 76)], puckPlay: null }
      ],
      points: [
        "Sell the reverse with your shoulders before you move the puck.",
        "The weak-side D has to present early — a stationary post is not a target.",
        "Wingers stay on the wall until the D-to-D is complete, then get up ice."
      ]
    },
    {
      id: "rim-wheel",
      name: "Rim & Wheel Breakout",
      category: "breakout",
      zone: "dz",
      level: "Juniors",
      tags: ["breakout", "rim", "wheel", "boards"],
      summary: "When the strong side is closed, rim the puck around the boards and wheel a winger back to it. Centre supports underneath, far wing stretches.",
      players: [
        O("G", 42.5, 13.6), O("LD", 24, 18), O("RD", 56, 34), O("C", 46, 46), O("LW", 18, 52), O("RW", 62, 60),
        X("X1", 32, 24), X("X2", 48, 34), X("X3", 22, 48), X("X4", 52, 68)
      ],
      puck: "LD",
      props: [],
      frames: [
        { note: "Strong side is gone. LD rims the puck hard around the glass, not softly into the forechecker's feet. RW wheels back to the far corner to meet it.", moves: [mv("RW", 74, 16, "skate", [80, 40]), mv("C", 58, 32), mv("LW", 16, 78)], puckPlay: dump("LD", 76, 14, [42.5, 3]) },
        { note: "RW collects on the move and hits the centre, who has swung underneath as the close support.", moves: [mv("LD", 40, 36)], puckPlay: pass("RW", "C") },
        { note: "Centre turns it up and finds the stretch wing on the far side. Don't hold the puck in the zone once you have a lane.", moves: [mv("RD", 48, 48)], puckPlay: pass("C", "LW") },
        { note: "Stretch wing carries it out over the blue line with the centre filling the middle lane.", moves: [mv("LW", 22, 92, "carry"), mv("C", 42, 78)], puckPlay: null }
      ],
      points: [
        "Rim it with enough pace to beat the first forechecker around the net.",
        "The winger wheels — they don't wait on the hash for a rim that's already gone.",
        "Centre support is low and on the puck side of the rim, not floating at the blue line."
      ]
    },
    {
      id: "strong-side-up",
      name: "Strong-Side Up Breakout",
      category: "breakout",
      zone: "dz",
      level: "All levels",
      tags: ["breakout", "strong side", "up", "juniors", "outlet"],
      summary: "The first breakout every team should be able to play clean: D up the strong-side wall, wing to centre, through the middle.",
      players: [
        O("G", 42.5, 13.6), O("LD", 22, 16), O("RD", 58, 30), O("C", 44, 42), O("LW", 18, 50), O("RW", 70, 58),
        X("X1", 34, 28), X("X2", 48, 40), X("X3", 24, 56)
      ],
      puck: "LD",
      props: [],
      frames: [
        { note: "Wing comes back down the wall on a good angle, stick on the ice, shoulder checking the forechecker. Centre swings to the strong side.", moves: [mv("LW", 16, 28), mv("C", 32, 44)], puckPlay: null },
        { note: "D makes the short, firm pass up the wall. If the wing is covered, the centre is the next look — never a blind flip.", moves: [], puckPlay: pass("LD", "LW") },
        { note: "Wing bumps it inside to the centre. The D who started the play gets up as the third man, not as a fourth forward.", moves: [mv("LD", 28, 48)], puckPlay: pass("LW", "C") },
        { note: "Centre carries through the middle and out over the blue line. Wings fill wide so the entry has three lanes.", moves: [mv("C", 40, 88, "carry"), mv("LW", 14, 76), mv("RW", 68, 80)], puckPlay: null }
      ],
      points: [
        "The winger meets the pass. They don't stand on the hash and hope.",
        "One touch from the wall to the centre. The breakout dies if the wing skates into traffic.",
        "Three lanes out of the zone: wide, middle, wide."
      ]
    },
    {
      id: "torpedo-122",
      name: "1-2-2 Torpedo Forecheck",
      category: "forecheck",
      zone: "oz",
      level: "Rep",
      tags: ["forecheck", "1-2-2", "torpedo", "pressure"],
      summary: "F1 torpedoes the puck from the inside out. The second wave reads the D-to-D, and the blue line stays connected above the puck.",
      players: [
        X("XG", 42.5, 13.6), X("X1", 24, 18), X("X2", 62, 28), X("X3", 44, 42), X("X4", 14, 36), X("X5", 72, 52),
        O("C", 34, 32), O("LW", 22, 50), O("RW", 52, 50), O("LD", 28, 72), O("RD", 58, 72)
      ],
      puck: "X1",
      props: [],
      frames: [
        { note: "F1 angles the retrieval from the inside out and takes away the middle. Strong-side winger locks the wall. Second forward sits in the lane to the centre.", moves: [mv("C", 26, 20), mv("LW", 14, 28), mv("RW", 40, 38)], puckPlay: null },
        { note: "Puck goes D-to-D. The off-puck forward torpedoes across and arrives as the pass does. F1 stays on the first side so it cannot come back.", moves: [mv("RW", 64, 26), mv("LD", 38, 58), mv("C", 28, 24)], puckPlay: pass("X1", "X2") },
        { note: "Next pass to their centre is squeezed by the high forward and the puck-side D. Nobody chases below the puck — the blue line stays intact.", moves: [mv("RW", 50, 40), mv("LD", 44, 50), mv("RD", 62, 68)], puckPlay: pass("X2", "X3") }
      ],
      points: [
        "Angle inside-out. If F1 takes the wide route, the breakout goes up the middle.",
        "The torpedo is a read, not a race to the far corner before the pass is made.",
        "D partners stay above the puck and within a stick of each other."
      ]
    },
    {
      id: "aggressive-212",
      name: "2-1-2 Aggressive Forecheck",
      category: "forecheck",
      zone: "oz",
      level: "Rep",
      tags: ["forecheck", "2-1-2", "aggressive", "pinch"],
      summary: "Two forwards pressure low, the third reads the lane, and the defence steps into anything that pops. A forecheck for teams that want the puck back in their end.",
      players: [
        X("XG", 42.5, 13.6), X("X1", 20, 14), X("X2", 64, 24), X("X3", 44, 40), X("X4", 16, 42), X("X5", 72, 48),
        O("LW", 26, 30), O("RW", 66, 34), O("C", 42, 48), O("LD", 30, 66), O("RD", 58, 66)
      ],
      puck: "X1",
      props: [],
      frames: [
        { note: "Both low forwards go. Puck-side winger takes the retrieval; the other winger attacks the far D before a reverse can start. Centre owns the middle lane.", moves: [mv("LW", 18, 18), mv("RW", 62, 22), mv("C", 42, 36)], puckPlay: null },
        { note: "They still get it across. The pre-rotated winger closes the new puck, and the centre slides into the next passing lane.", moves: [mv("RW", 66, 22), mv("C", 54, 32), mv("LD", 38, 54)], puckPlay: pass("X1", "X2") },
        { note: "If it squirts up the wall, the puck-side D steps and angles it. The low forward who started the forecheck replaces high — the shape never goes flat.", moves: [mv("RD", 70, 46), mv("LW", 32, 52), mv("LD", 24, 60)], puckPlay: pass("X2", "X5") }
      ],
      points: [
        "The second forechecker has to be early on the far D. Late is just a 1-2-2.",
        "Centre does not get sucked to the corner. The lane is the job.",
        "A pinch from the blue line only happens when the forward underneath is already there."
      ]
    },
    {
      id: "trap-131",
      name: "1-3-1 Neutral Zone Trap",
      category: "forecheck",
      zone: "full",
      level: "Senior",
      tags: ["trap", "neutral zone", "1-3-1", "gap"],
      summary: "One forward steers the puck wide, three across the neutral zone take away the middle, and the safety stays behind the play. Jump the first east-west pass.",
      players: [
        O("C", 58, 150), O("LW", 24, 114), O("LD", 44, 110), O("RW", 66, 116), O("RD", 42, 70),
        X("X1", 72, 164), X("X2", 48, 172), X("X3", 26, 160), X("X4", 40, 186), X("X5", 60, 180)
      ],
      puck: "X1",
      props: [],
      frames: [
        { note: "The high forward angles the carrier toward the wall and takes away a straight line through the middle. The three across slide as a wall, not as three individuals.", moves: [mv("C", 70, 152), mv("X1", 76, 150, "carry"), mv("RW", 74, 128), mv("LD", 58, 118), mv("LW", 38, 112)], puckPlay: null },
        { note: "They try to bump it off the wall into the middle. The wide forward jumps the lane and comes out with the puck.", moves: [mv("RW", 74, 140), mv("C", 62, 142)], puckPlay: pass("X1", "RW") },
        { note: "Turn it the other way immediately. Middle lane through centre ice, stretch wing on the far side, and the trap becomes a rush.", moves: [mv("RW", 56, 102, "carry"), mv("LW", 22, 84), mv("C", 46, 124)], puckPlay: null }
      ],
      points: [
        "Steer first, then jump. A fly-by at centre ice is not a trap.",
        "The three across have to move on the same cue or a seam opens between them.",
        "Once you steal it, get it out of the trap and into space. Don't curl back into their forecheck."
      ]
    },
    {
      id: "high-low-cycle",
      name: "High-Low Cycle",
      category: "offense",
      zone: "oz",
      level: "All levels",
      tags: ["cycle", "high low", "offensive zone", "half wall"],
      summary: "Low player becomes the high player, high player becomes the low player, and the puck works the strong side until a shot from the dot shows up.",
      players: [
        O("RW", 70, 40), O("C", 76, 16), O("LW", 30, 26), O("LD", 32, 70), O("RD", 56, 66),
        X("XG", 42.5, 13.6), X("X1", 66, 30), X("X2", 72, 46), X("X3", 48, 22), X("X4", 40, 56), X("X5", 24, 40)
      ],
      puck: "RW",
      props: [],
      frames: [
        { note: "Puck carrier on the half wall carries low through the corner. The low forward cycles up to the half wall and replaces them. That exchange is the cycle.", moves: [mv("RW", 78, 14, "carry", [82, 28]), mv("C", 66, 44)], puckPlay: null },
        { note: "Corner finds the new player on the wall. Weak-side forward starts to drift toward the net in case the coverage turns its head.", moves: [mv("LW", 40, 22)], puckPlay: pass("RW", "C") },
        { note: "Wall player attacks the inside dot with the puck on their forehand. Net-front player gets to the paint and holds.", moves: [mv("C", 56, 34, "carry"), mv("LW", 46, 18, "screen")], puckPlay: null },
        { note: "Shot from the dot. If the shot isn't there, the low player is still in the corner for another lap.", moves: [], puckPlay: shot("C", 41.4, 8.4) }
      ],
      points: [
        "Cycle on the puck side. The weak side stays patient until the defence over-rotates.",
        "The player going up the wall has to arrive as the puck does, not after a second of standing.",
        "Net-front screen stays outside the crease and moves their feet when the shot comes."
      ]
    },
    {
      id: "drop-pass-entry",
      name: "Drop-Pass Zone Entry",
      category: "offense",
      zone: "oz",
      level: "Rep",
      tags: ["entry", "drop pass", "zone entry", "blue line"],
      summary: "Carry just enough speed across the blue line to draw the gap, leave the puck for a late trailer, and drive the net.",
      players: [
        O("RW", 64, 92), O("C", 52, 96), O("LW", 18, 86), O("LD", 34, 96), O("RD", 74, 82),
        X("X1", 60, 62), X("X2", 40, 48), X("X3", 24, 32), X("X4", 70, 38), X("XG", 42.5, 13.6)
      ],
      puck: "RW",
      props: [],
      frames: [
        { note: "Carry the puck just over the blue line with your body between the puck and the gap. The trailer is already in the lane, not still at centre ice.", moves: [mv("RW", 62, 70, "carry"), mv("C", 58, 80), mv("LW", 18, 64)], puckPlay: null },
        { note: "Leave it. The drop is a short pass backward into the trailer's stick, early enough that the defender chasing the carrier is already past it.", moves: [], puckPlay: pass("RW", "C", true) },
        { note: "Trailer walks it into the slot with a head of steam. The original carrier drives the net and the far wing attacks the back post.", moves: [mv("C", 50, 44, "carry"), mv("RW", 72, 22, "skate", [78, 46]), mv("LW", 24, 30)], puckPlay: null },
        { note: "Shot from the high slot once the net drive has pulled a defender. Far-side forward finishes on the paint.", moves: [mv("LW", 40, 18, "screen")], puckPlay: shot("C", 41.5, 8.6) }
      ],
      points: [
        "The drop has to be a pass, not a dead puck in the neutral zone.",
        "The carrier must keep skating after they leave it. Stopping sells the play away.",
        "Trailer catches on the move, facing the middle of the ice, and gets a shot before the box recovers."
      ]
    },
    {
      id: "overload-backdoor",
      name: "Overload to Backdoor",
      category: "offense",
      zone: "oz",
      level: "All levels",
      tags: ["overload", "backdoor", "weak side", "offensive zone"],
      summary: "Load three forwards on the strong side, pull the defence with them, then cut the weak-side backdoor underneath.",
      players: [
        O("RW", 72, 36), O("C", 76, 16), O("LW", 66, 50), O("LD", 34, 70), O("RD", 58, 64),
        X("XG", 42.5, 13.6), X("X1", 64, 30), X("X2", 70, 48), X("X3", 50, 22), X("X4", 42, 58), X("X5", 26, 38)
      ],
      puck: "RW",
      props: [],
      frames: [
        { note: "The overload is real: three forwards on one side, puck on the wall, point ready. Bump it up to the weak-side D, who is the quiet player in this look.", moves: [mv("LW", 58, 44)], puckPlay: pass("RW", "RD") },
        { note: "As the defence leans to the pile, the third forward cuts under them all the way to the back post. The point walks down to change the angle.", moves: [mv("LW", 30, 16, "skate", [40, 32]), mv("RD", 52, 50, "carry"), mv("C", 74, 14)], puckPlay: null },
        { note: "Pass to the backdoor, on the ice, through the seam under the defence. The low decoy stays on the strong-side post so someone is still there if it comes back.", moves: [], puckPlay: pass("RD", "LW") },
        { note: "One-touch tap-in. LW buries it first time, far side into the back of the net, before the goalie can push across.", moves: [], puckPlay: shot("LW", 43.6, 8.4) }
      ],
      points: [
        "Don't cut early. The overload has to hold for a second or the weak side is covered before you arrive.",
        "The pass to the backdoor is on the ice. A saucer into traffic is a turnover at the blue line.",
        "The strong-side corner is the release if the backdoor is jumped."
      ]
    },
    {
      id: "umbrella-131",
      name: "1-3-1 Umbrella Power Play",
      category: "powerplay",
      zone: "oz",
      level: "All levels",
      tags: ["power play", "umbrella", "1-3-1", "bumper", "one timer"],
      summary: "Quarterback at the top, two flanks, a bumper in the slot and a net-front screen. The one-timer look opens the seam to the bumper.",
      players: [
        O("LD", 42.5, 74), O("LW", 18, 52), O("RW", 68, 50), O("C", 42.5, 42), O("RD", 48, 22),
        X("XG", 42.5, 13.6), X("X1", 42, 60), X("X2", 28, 44), X("X3", 56, 44), X("X4", 44, 26)
      ],
      puck: "LD",
      props: [],
      frames: [
        { note: "Point fakes the shot and moves it to the one-timer flank. Net-front gets on the paint. Bumper seals the middle so a killer can't slide through.", moves: [mv("RD", 44, 18, "screen"), mv("C", 44, 40)], puckPlay: pass("LD", "RW") },
        { note: "The flank doesn't force the one-timer into a stick. Short bump through the seam to the bumper once the killer steps out.", moves: [mv("X3", 64, 48), mv("X1", 42, 52)], puckPlay: pass("RW", "C") },
        { note: "Bumper shot, quick, before the recovery. Screen holds and doesn't turn to watch the puck.", moves: [], puckPlay: shot("C", 41.5, 8.4) }
      ],
      points: [
        "The flank has two looks: shoot it, or the bump. Hunting only the one-timer makes the kill's job easy.",
        "Bumper catches with their feet set toward the net, not facing the flank.",
        "Net-front wins the rebound. Somebody has to be there when the shot is blocked."
      ]
    },
    {
      id: "overload-low-pp",
      name: "Overload Down-Low PP",
      category: "powerplay",
      zone: "oz",
      level: "Rep",
      tags: ["power play", "overload", "down low", "goal line", "one timer"],
      summary: "Work the puck from behind the net to the goal line, walk it up the wall, and find the circle for a one-timer once the box collapses.",
      players: [
        O("C", 58, 7), O("RW", 72, 14), O("LW", 52, 22), O("RD", 62, 48), O("LD", 36, 70),
        X("XG", 42.5, 13.6), X("X1", 40, 58), X("X2", 62, 36), X("X3", 68, 22), X("X4", 48, 24)
      ],
      puck: "C",
      props: [],
      frames: [
        { note: "Puck starts behind the net. Play it to the goal-line forward and let the net-front screen take the goalie's eyes.", moves: [mv("LW", 46, 18, "screen")], puckPlay: pass("C", "RW") },
        { note: "Walk it up the wall. The box has to choose: stay on the goal line or go with you. The circle forward slides into the shooting lane while they decide.", moves: [mv("RW", 74, 34, "carry"), mv("RD", 58, 40)], puckPlay: null },
        { note: "Once a killer steps up the wall, the down-low pass back to the circle is the play.", moves: [mv("X2", 70, 32)], puckPlay: pass("RW", "RD") },
        { note: "One-timer from the top of the circle. Low screen stays.", moves: [], puckPlay: shot("RD", 41.4, 8.4) }
      ],
      points: [
        "The goal-line player has to be a threat to walk it out, or the box never moves.",
        "Don't shoot the first look from the wall into three shin pads.",
        "The point stays as the weak-side release if the kill jumps both down-low options."
      ]
    },
    {
      id: "bumper-seam",
      name: "Bumper Seam Play",
      category: "powerplay",
      zone: "oz",
      level: "Senior",
      tags: ["power play", "bumper", "seam", "one timer"],
      summary: "A cross-ice seam into the bumper, then straight through to the far flank. The kill can't slide both ways at once.",
      players: [
        O("LW", 18, 50), O("C", 42.5, 40), O("RW", 70, 46), O("LD", 42, 72), O("RD", 46, 20),
        X("XG", 42.5, 13.6), X("X1", 42, 58), X("X2", 30, 46), X("X3", 58, 42), X("X4", 46, 26)
      ],
      puck: "LW",
      props: [],
      frames: [
        { note: "Flank hits the bumper through the seam between the high killer and the strong-side killer. The bumper does not drift down to help the pass.", moves: [mv("X2", 22, 50)], puckPlay: pass("LW", "C") },
        { note: "One touch, far side. The bumper's job is the extra passer, not a hero shot, when the far flank is alone.", moves: [mv("X1", 36, 48), mv("RW", 70, 44)], puckPlay: pass("C", "RW") },
        { note: "Far-side one-timer. Net-front ties up the stick in front of the goalie.", moves: [mv("RD", 44, 18, "screen")], puckPlay: shot("RW", 41.3, 8.5) }
      ],
      points: [
        "The seam is the ice between two killers, not the ice beside them. Wait until a stick leaves the lane.",
        "Bumper passes are one touch. A second stickhandle lets the kill recover downhill.",
        "If the far one-timer is covered, the bumper keeps it and shoots it themselves."
      ]
    },
    {
      id: "diamond-pk",
      name: "Diamond PK Rotation",
      category: "penaltykill",
      zone: "dz",
      level: "All levels",
      tags: ["penalty kill", "diamond", "rotation", "4v5"],
      summary: "A diamond in the zone: one high, two wide, one low. Rotate toward the puck and compress when it hits the bumper. Don't chase out to the blue line.",
      players: [
        O("G", 42.5, 13.6), O("C", 42, 56), O("LW", 24, 38), O("RW", 64, 38), O("LD", 42, 20),
        X("X1", 42, 74), X("X2", 16, 50), X("X3", 70, 48), X("X4", 44, 42), X("X5", 50, 22)
      ],
      puck: "X1",
      props: [],
      frames: [
        { note: "Puck at the point. The high forward takes a step but stays inside the dots — a fly-by at the blue line opens the whole seam.", moves: [mv("C", 42, 64)], puckPlay: null },
        { note: "Puck slides to the right flank. That side's killer closes the shot, the high forward slides across, and the low player shades the new post.", moves: [mv("RW", 68, 46), mv("C", 54, 50), mv("LD", 52, 18), mv("LW", 34, 32)], puckPlay: pass("X1", "X3") },
        { note: "Bump to the bumper. Low player challenges the shot, high forward drops into the lane, and the flank killer sinks so the box doesn't split.", moves: [mv("LD", 48, 30), mv("C", 40, 38), mv("RW", 60, 32)], puckPlay: pass("X3", "X4") }
      ],
      points: [
        "Move on the pass, not after the shot is already off the stick.",
        "The low player owns the net-front and the bumper. Those two threats are the kill.",
        "When the puck goes back to the point, the diamond snaps back to centre. Don't stay shifted."
      ]
    },
    {
      id: "wedge-box-pk",
      name: "Wedge+1 Box PK",
      category: "penaltykill",
      zone: "dz",
      level: "All levels",
      tags: ["penalty kill", "box", "wedge", "overload"],
      summary: "Four in a compact box, plus one aggressive forward. The wedge chases the puck above the dots. The box does not.",
      players: [
        O("G", 42.5, 13.6), O("C", 42, 58), O("LW", 26, 32), O("RW", 64, 32), O("LD", 32, 16), O("RD", 56, 16),
        X("X1", 70, 42), X("X2", 76, 16), X("X3", 50, 22), X("X4", 46, 70), X("X5", 60, 30)
      ],
      puck: "X1",
      props: [],
      frames: [
        { note: "The wedge pressures the half-wall puck. Strong side of the box lifts just enough to take away the pass down the wall. Weak side stays home.", moves: [mv("C", 66, 44), mv("RW", 68, 30), mv("LW", 28, 28), mv("RD", 50, 16)], puckPlay: null },
        { note: "Puck goes down low. The wedge does not follow it under the hash — the box has that. Strong-side forward closes the corner and the far D slides through the front.", moves: [mv("C", 60, 36), mv("RW", 74, 20), mv("LD", 48, 15), mv("LW", 24, 30)], puckPlay: pass("X1", "X2") },
        { note: "If they look back to the point, the wedge retreats hard into that lane and the box squares up again. Net-front D never wanders to the corner.", moves: [mv("C", 46, 62), mv("RW", 66, 28), mv("LD", 36, 16), mv("RD", 54, 16)], puckPlay: null }
      ],
      points: [
        "The +1 does the skating. If the box chases too, you are a 5-man scramble on a 4-man kill.",
        "Collapse low when the puck is low. Shots from the goal line are the goalie's.",
        "Talk. The wedge has their back to the box half the time and needs the point called out."
      ]
    },
    {
      id: "ozone-winback",
      name: "O-Zone Win-Back One-Timer",
      category: "faceoff",
      zone: "oz",
      level: "Rep",
      tags: ["faceoff", "offensive zone", "one timer", "win back"],
      summary: "Offensive-zone draw on the strong dot. Win it back to the point, not ahead, and the one-timer is already teed up.",
      players: [
        O("C", 62, 34), O("LW", 52, 24), O("RW", 78, 30), O("RD", 54, 54), O("LD", 34, 70),
        X("XG", 42.5, 13.6), X("X1", 67, 28), X("X2", 74, 22), X("X3", 48, 26), X("X4", 58, 48), X("X5", 40, 62)
      ],
      puck: "C",
      props: [],
      frames: [
        { note: "Win it backward. Centre pulls the puck to the shooter at the top of the circle. Net-front winger leaves on the win and gets to the paint. Boards winger ties up a stick.", moves: [mv("LW", 46, 18, "screen"), mv("RW", 76, 28, "screen")], puckPlay: pass("C", "RD") },
        { note: "One-timer immediately. The play is the first touch, not a walk and a reset.", moves: [], puckPlay: shot("RD", 41.4, 8.4) }
      ],
      points: [
        "The centre's job is the win back, not a shot of their own.",
        "Shooter is set with the puck-side foot loaded before the puck is dropped.",
        "If the win is clean the other way, the planned one-timer is off. Live to play another draw."
      ]
    },
    {
      id: "nz-bump-go",
      name: "Neutral Zone Bump & Go",
      category: "faceoff",
      zone: "full",
      level: "Juniors",
      tags: ["faceoff", "neutral zone", "bump", "rush"],
      summary: "Neutral-zone draw. Centre bumps the puck forward into space and the winger is already leaving. It's a race, not a set play.",
      players: [
        O("C", 64.5, 84), O("RW", 74, 88), O("LW", 34, 98), O("LD", 40, 120), O("RD", 58, 112),
        X("X1", 64.5, 76), X("X2", 40, 80), X("X3", 70, 104), X("X4", 30, 132), X("X5", 55, 146)
      ],
      puck: "C",
      props: [],
      frames: [
        { note: "On the win, bump it past the dot into space on the wall and go. The winger times the leave so they're not offside and not flat-footed.", moves: [mv("RW", 70, 62), mv("LW", 36, 60)], puckPlay: dump("C", 70, 62, [68, 74]) },
        { note: "Winger gathers it inside the blue line and attacks the slot with speed. Far wing drives the back post. Centre joins late as the third player.", moves: [mv("RW", 56, 36, "carry"), mv("LW", 34, 22), mv("C", 60, 66)], puckPlay: null },
        { note: "Shot from the slot before the defence can square up. Back-post player is there for a rebound, not for a curl.", moves: [], puckPlay: shot("RW", 41.3, 8.5) }
      ],
      points: [
        "The bump has to be forward. A pass to a standing winger lets their centre recover.",
        "Winger stays onside until the puck crosses. A great bump with an early skate is a whistle.",
        "Shoot it. The play is the rush, not a regroup at their blue line."
      ]
    },
    {
      id: "box-plus-one",
      name: "Box+1 Low Coverage",
      category: "defense",
      zone: "dz",
      level: "All levels",
      tags: ["defensive zone", "box plus one", "low coverage", "cycle"],
      summary: "A box under the dots with one high forward taking away the point. On a rim, the D slide through the front — nobody chases the puck around the net.",
      players: [
        O("G", 42.5, 13.6), O("LD", 32, 22), O("RD", 52, 16), O("LW", 20, 32), O("RW", 68, 34), O("C", 42, 60),
        X("X1", 18, 16), X("X2", 16, 38), X("X3", 48, 24), X("X4", 70, 44), X("X5", 40, 72)
      ],
      puck: "X1",
      props: [],
      frames: [
        { note: "Puck in the corner. Strong-side forward closes on an angle, strong-side D supports inside so it can't get to the slot. The high forward already owns the point lane.", moves: [mv("LW", 16, 20), mv("LD", 26, 20), mv("C", 30, 66), mv("RD", 46, 16)], puckPlay: null },
        { note: "They rim it behind the net. Do not chase. Weak-side D slides through the crease to the new post, strong-side D replaces on the front, and the new-side forward meets the puck.", moves: [mv("X1", 70, 8, "carry", [42.5, 3]), mv("RD", 64, 16), mv("LD", 44, 16), mv("RW", 74, 22), mv("LW", 24, 36), mv("C", 46, 64)], puckPlay: null },
        { note: "New side is set and the box is low again. The high forward is still between the puck and the point. Net-front D does not follow the play into the corner.", moves: [mv("RW", 76, 14), mv("RD", 66, 20), mv("LD", 46, 16), mv("C", 48, 62), mv("LW", 22, 34)], puckPlay: null }
      ],
      points: [
        "Inside-out on the close. You can give the boards. You cannot give the slot.",
        "Rims are a slide, not a footrace around the net.",
        "The +1 stays above the puck. If they get pulled low, the point shot is the whole play against you."
      ]
    }
  ];

  PP.myPlays = function () { return PP.store.get("plays", []); };
  PP.findPlay = function (id) {
    if (!id) return null;
    const lib = PP.PLAYS.find((p) => p.id === id);
    if (lib) return lib;
    return PP.myPlays().find((p) => p.id === id) || null;
  };
  PP.isLibrary = function (id) { return PP.PLAYS.some((p) => p.id === id); };
})();
