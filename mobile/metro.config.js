/**
 * The app shares the web app's logic (API client, TanStack Query hooks,
 * Redux store, types) straight from the parent folder — nothing is copied.
 *
 *   `@/x`  → `mobile/src/x` if it exists, else the web app's `x`.
 *            So a file under `src/` with the same path as a web file
 *            (e.g. `src/lib/supabase/client.ts`) replaces it on mobile.
 *   bare imports from shared files (`react`, `@tanstack/react-query`…)
 *            → resolved from this app's node_modules, so there is only
 *            ever one React.
 *   `sonner` → `sonner-native` (same toast API).
 *
 * `tsconfig.json` mirrors the `@/x` lookup order for type-checking.
 */
const path = require('path')
const fs = require('fs')
const { getDefaultConfig } = require('expo/metro-config')

const appRoot = __dirname
const srcRoot = path.join(appRoot, 'src')
const webRoot = path.resolve(appRoot, '..')

// Web folders the app imports from. Keep this list tight — Metro watches
// every file in it.
const SHARED_DIRS = ['lib', 'hooks', 'contexts', 'store', 'types', 'constants', 'utils', 'app/hub']

const MODULE_ALIASES = { sonner: 'sonner-native' }

const config = getDefaultConfig(appRoot)

config.watchFolders = SHARED_DIRS.map(d => path.join(webRoot, d)).filter(d => fs.existsSync(d))

const isShared = file => file.startsWith(webRoot + path.sep) && !file.startsWith(appRoot + path.sep)
const isBare = name => !name.startsWith('.') && !name.startsWith('/') && !name.startsWith('@/')

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName.startsWith('@/')) {
    const rest = moduleName.slice(2)
    const bases = rest.startsWith('assets/') ? [appRoot] : [srcRoot, webRoot]
    for (const base of bases) {
      try {
        return context.resolveRequest(context, path.join(base, rest), platform)
      } catch {
        // Not under this root — try the next one.
      }
    }
  }

  const target = MODULE_ALIASES[moduleName] ?? moduleName
  if (isBare(target) && isShared(context.originModulePath)) {
    return context.resolveRequest(
      { ...context, originModulePath: path.join(appRoot, 'package.json') },
      target,
      platform,
    )
  }
  return context.resolveRequest(context, target, platform)
}

module.exports = config
