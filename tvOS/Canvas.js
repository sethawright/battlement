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

class Gradient {
  constructor(...shape) { this.shape = shape; this.stops = [] }
  addColorStop(at,color) { this.stops.push(at,color) }
}
const styles = ['fillStyle','strokeStyle','font','lineWidth','lineCap','lineJoin','textAlign','globalAlpha']
// The subset of CanvasRenderingContext2D that the painters use. Paths are
// recorded here and cross to Swift once, when they are filled or stroked.
class Canvas {
  constructor(surface) {
    this.surface = surface
    this.stack = []
    this.path = []
    this.globalAlpha = 1
    this.lineWidth = 1
    this.lineCap = 'butt'
    this.lineJoin = 'miter'
    this.textAlign = 'center'
    this.font = '10px monospace'
    this.fillStyle = this.strokeStyle = '#000'
  }
  save() {
    this.stack.push(styles.map(name => this[name]))
    this.surface.save()
  }
  restore() {
    if (!this.stack.length) return
    const values = this.stack.pop()
    styles.forEach((name,i) => this[name] = values[i])
    this.surface.restore()
  }
  translate(x,y) { this.surface.translate(x,y) }
  rotate(a) { this.surface.rotate(a) }
  scale(x,y) { this.surface.scale(x,y) }
  beginPath() { this.path = [] }
  moveTo(x,y) { this.path.push(0,x,y) }
  lineTo(x,y) { this.path.push(this.path.length ? 1 : 0,x,y) }
  quadraticCurveTo(a,b,x,y) { this.path.push(2,a,b,x,y) }
  bezierCurveTo(a,b,c,d,x,y) { this.path.push(3,a,b,c,d,x,y) }
  closePath() { this.path.push(4) }
  rect(x,y,w,h) { this.path.push(5,x,y,w,h) }
  arc(x,y,r,from=0,to=Math.PI*2,reverse=false) {
    if (Math.abs(to-from) >= Math.PI*2) this.path.push(6,x-r,y-r,2*r,2*r)
    else this.path.push(7,x,y,r,from,to,reverse ? 1 : 0)
  }
  ellipse(x,y,rx,ry,turn=0,from=0,to=Math.PI*2) {
    this.path.push(8,x,y,rx,ry,turn,from,to)
  }
  roundRect(x,y,w,h,r=0) {
    this.path.push(9,x,y,w,h,Math.max(0,Math.min(Array.isArray(r) ? r[0] : r,w/2,h/2)))
  }
  clip() { this.surface.clip(this.path) }
  fill() { this.paint(this.path,this.fillStyle,0) }
  stroke() { this.paint(this.path,this.strokeStyle,this.lineWidth) }
  paint(path,style,line) {
    if (style instanceof Gradient) {
      this.surface.gradient(path,style.shape,style.stops,line,this.globalAlpha)
    } else if (path.length === 5 && path[0] > 4 && path[0] < 7) {
      this.surface.shape(path[1],path[2],path[3],path[4],style,line,path[0] === 6,this.globalAlpha)
    } else this.surface.trace(path,style,line,this.lineCap,this.lineJoin,this.globalAlpha)
  }
  createLinearGradient(...at) { return new Gradient(...at) }
  createRadialGradient(...at) { return new Gradient(...at) }
  fillRect(x,y,w,h) { this.paint([5,x,y,w,h],this.fillStyle,0) }
  strokeRect(x,y,w,h) { this.paint([5,x,y,w,h],this.strokeStyle,this.lineWidth) }
  drawImage(image,x,y,w=image.width,h=image.height) { this.surface.blit(image.getContext('2d').surface,x,y,w,h) }
  get size() { return Number(this.font.match(/([\d.]+)px/)[1]) }
  get face() { return this.font.includes('Avenir') ? 'sans' : this.font.includes('Georgia') ? 'serif' : 'mono' }
  measureText(s) { return {width:this.surface.measure(String(s),this.size,this.face)} }
  fillText(s,x,y,max=0) { this.text(s,x,y,max,this.fillStyle,0) }
  strokeText(s,x,y,max=0) { this.text(s,x,y,max,this.strokeStyle,this.lineWidth) }
  text(s,x,y,max,color,line) {
    s = String(s)
    if (s) this.surface.label(s,x,y,this.size,max,color,line,this.textAlign,this.face,this.globalAlpha)
  }
}

function render(surface, message) {
  if(message[0]!=="{"&&loadGame.has(message))return loadGame(message).cover(new Canvas(surface))
  if(message==="backgammon")return backCover(new Canvas(surface))
  if(message==="cribbage")return cribCover(new Canvas(surface))
  if(message==="chess")return chessCover(new Canvas(surface))
  if(message===""||message==="skytilt")return skyCover(new Canvas(surface))
  const state = JSON.parse(message)
  if(loadGame.has(state.kind)) {
    const canvas = new Canvas(surface)
    canvas.save()
    try { return loadGame(state.kind).paint(canvas,state) }
    finally { while(canvas.stack.length)canvas.restore() }
  }
  if(state.kind==="backgammon")return paintBack(new Canvas(surface),state,state.game.preview?.from,state.game.preview?.to)
  if(state.kind==="cribbage")return paintCrib(new Canvas(surface),state)
  if(state.kind==="chess")return paintChess(new Canvas(surface),state)
  if(state.kind==="skytilt")return paintSky(new Canvas(surface),state)
  if(state.kind==="crosscourt")return paintCourt(new Canvas(surface),state)
  paint(new Canvas(surface), {...state, received:0, previous:null, localAim:null})
}
