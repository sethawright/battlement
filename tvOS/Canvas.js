// Only local, bundled code runs here. Incoming messages are JSON data.
const performance = { now: () => 0 }
const document = {
  body: { classList: { contains: () => false } },
  createElement() {
    return {
      getContext() {
        return this.context ??= new Canvas(makeSurface(this.width, this.height))
      }
    }
  }
}

// The subset of CanvasRenderingContext2D used by view.js.
class Canvas {
  constructor(surface) {
    this.surface = surface
    this.stack = []
    this.globalAlpha = 1
  }
  save() {
    this.stack.push([this.fillStyle, this.strokeStyle, this.font, this.lineWidth, this.globalAlpha])
    this.surface.save()
  }
  restore() {
    ;[this.fillStyle, this.strokeStyle, this.font, this.lineWidth, this.globalAlpha] = this.stack.pop()
    this.surface.restore()
  }
  translate(x,y) { this.surface.translate(x,y) }
  rotate(a) { this.surface.rotate(a) }
  scale(x,y) { this.surface.scale(x,y) }
  beginPath() { this.path = null }
  rect(x,y,w,h) { this.path = [x,y,w,h] }
  clip() { this.surface.clip(...this.path) }
  arc(x,y,r) { this.path = [x-r,y-r,2*r,2*r] }
  fill() { this.surface.shape(...this.path,this.fillStyle,0,true,this.globalAlpha) }
  stroke() { this.surface.shape(...this.path,this.strokeStyle,this.lineWidth,true,this.globalAlpha) }
  fillRect(x,y,w,h) { this.surface.shape(x,y,w,h,this.fillStyle,0,false,this.globalAlpha) }
  strokeRect(x,y,w,h) { this.surface.shape(x,y,w,h,this.strokeStyle,this.lineWidth,false,this.globalAlpha) }
  drawImage(image,x,y,w,h) { this.surface.blit(image.context.surface,x,y,w,h) }
  fillText(s,x,y,max=0) { this.text(s,x,y,max,this.fillStyle,0) }
  strokeText(s,x,y,max=0) { this.text(s,x,y,max,this.strokeStyle,this.lineWidth) }
  text(s,x,y,max,color,line) {
    if (s) this.surface.label(String(s),x,y,Number(this.font.match(/([\d.]+)px/)[1]),max,color,line)
  }
}

function render(surface, message) {
  if(message==="backgammon")return backCover(new Canvas(surface))
  if(message==="cribbage")return cribCover(new Canvas(surface))
  if(message==="chess")return chessCover(new Canvas(surface))
  if(message==="")return skyCover(new Canvas(surface))
  const state = JSON.parse(message)
  if(state.kind==="backgammon")return paintBack(new Canvas(surface),state,state.game.preview?.from,state.game.preview?.to)
  if(state.kind==="cribbage")return paintCrib(new Canvas(surface),state)
  if(state.kind==="chess")return paintChess(new Canvas(surface),state)
  if(state.kind==="skytilt")return paintSky(new Canvas(surface),state)
  if(state.kind==="crosscourt")return paintCourt(new Canvas(surface),state)
  paint(new Canvas(surface), {...state, received:0, previous:null, localAim:null})
}
