/**
 * Where the Extensions section's switches save: the user's settings unless they pick this project, which needs the
 * project's setup chosen. A project's settings file is usually committed, so a personal switch never lands there.
 */
export function switchScope(local: boolean, chosen?: 'project' | 'user') {
  return local && chosen === 'project' ? 'project' : 'user'
}
