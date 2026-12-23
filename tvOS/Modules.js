// A small loader for the bundled game modules. JavaScriptCore has no public
// module API, so rewrite the two forms that games/README.md allows.
function moduleLoader(read, document) {
  const loaded = {}
  return function load(path) {
    if (loaded[path]) return loaded[path]
    const out = loaded[path] = {}, names = []
    const folder = path.split('/').slice(0,-1)
    const resolve = from => {
      const parts = [...folder]
      for (const part of from.split('/')) {
        if (part === '..') parts.pop()
        else if (part !== '.') parts.push(part)
      }
      return parts.join('/')
    }
    const code = read(path)
      .replace(/^import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"];?/gm, (_,list,from) =>
        `const {${list.replace(/\s+as\s+/g,':')}} = load(${JSON.stringify(resolve(from))});`)
      .replace(/^export\s+((?:async\s+)?(?:const|let|function\*?|class)\s+)([\w$]+)/gm, (_,start,name) => {
        names.push(name)
        return start + name
      })
    const other = code.match(/^(import|export)\b.*/m)
    if (other) throw Error(path + ' uses an unsupported form: ' + other[0])
    new Function('load','out','document',code + `\nObject.assign(out,{${names.join(',')}})`)(load,out,document)
    return out
  }
}
