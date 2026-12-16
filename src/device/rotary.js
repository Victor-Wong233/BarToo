// Mechanical position belongs to the encoder, never to the selected value.
// The outer rim follows a circular gesture, the centre keeps linear dragging.
export function beginTurn(x,y,rect,detents) {
  if(rect){
    const radius=Math.min(rect.width,rect.height)/2
    const u=x-rect.left-rect.width/2, v=y-rect.top-rect.height/2
    const distance=Math.hypot(u,v)
    if(distance>=radius*.55 && distance<=radius*1.08){
      // On a phone a full detent can span just 5 CSS pixels. A fixed
      // desktop drag threshold would misread a turn as a press.
      const slop=Math.min(7,distance*Math.sin(Math.PI/detents))
      return {u,v,angle:Math.atan2(v,u),deadZone:radius*.2,detents,position:0,ticks:0,slop}
    }
  }
  return {axis:null,ticks:0}
}

export function moveTurn(turn,dx,dy) {
  let next
  if(turn.detents){
    const x=turn.u+dx,y=turn.v+dy
    if(Math.hypot(x,y)<turn.deadZone){turn.angle=null;return 0}
    const a=Math.atan2(y,x)
    if(turn.angle!=null){
      // Resolve the short arc across ±π without rewinding the pointer.
      const delta=a-turn.angle
      turn.position+=Math.atan2(Math.sin(delta),Math.cos(delta))*turn.detents/(2*Math.PI)
    }
    turn.angle=a
    next=Math.round(turn.position)
  }else{
    turn.axis??=Math.abs(dy)>=Math.abs(dx)?'y':'x'
    next=Math.trunc((turn.axis==='y'?-dy:dx)/9)
  }
  const ticks=next-turn.ticks
  turn.ticks=next
  return ticks
}

// Only the ring represents the current setting. An unbounded tick count
// keeps the cap moving forward through 360°, including beyond a value limit.
export function createEncoder(dials,detents){
  let position=0,limit=0
  for(const dial of dials)dial.style.setProperty('--bt-angle','0deg')
  return {
    turn(ticks,edge){
      position+=ticks
      for(const dial of dials){
        dial.style.setProperty('--bt-angle',position*360/detents+'deg')
        if(!edge || limit!==edge)dial.dataset.pulse=dial.dataset.pulse==='a'?'b':'a'
        dial.toggleAttribute('data-at-limit',!!edge)
      }
      limit=edge
    },
    ring(colors,highlight){
      const span=264/colors.length, gap=Math.min(2,span*.17)
      const start=highlight*span
      const stops=colors.map((c,i)=>c+' '+(i*span+gap/2)+'deg '+((i+1)*span-gap/2)+'deg, transparent 0 '+((i+1)*span+gap/2)+'deg')
      const ring='conic-gradient(from 228deg, transparent 0 '+gap/2+'deg, '+stops.join(',')+',transparent 0)'
      for(const dial of dials){
        if(dial.classList.contains('bt-knob-row'))continue
        dial.style.setProperty('--bt-ring',ring)
        dial.style.setProperty('--bt-pulse-start',(228+start+gap/2)+'deg')
        dial.style.setProperty('--bt-pulse-width',(span-gap)+'deg')
      }
    }
  }
}
