export function isCommit(value: unknown): value is string {
  return typeof value === 'string' && /^(?:[a-f\d]{40}|[a-f\d]{64})$/i.test(value.trim())
}

export function sourceCommit(env: NodeJS.ProcessEnv) {
  return [
    env.BUILD_COMMIT,
    env.SOURCE_COMMIT,
    env.GITHUB_SHA,
    env.RENDER_GIT_COMMIT,
    env.RAILWAY_GIT_COMMIT_SHA,
    env.RAILWAY_GIT_COMMIT,
  ]
    .find(isCommit)
    ?.trim()
}
