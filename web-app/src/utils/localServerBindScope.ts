/** Interpret a configured bind address, not actual network reachability. */
export function localServerBindScope(host: unknown) {
  if (host === '127.0.0.1') return 'bindLoopback' as const
  if (host === '0.0.0.0') return 'bindAllInterfaces' as const
  return 'bindUnknown' as const
}
