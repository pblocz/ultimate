/**
 * Models & logins: the section of the Settings page that shows which providers have a login here, how each one is
 * configured, and the two ways into the login dialog.
 */
import { LogInIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useModels, useUltimate } from '@/sdk'
import type { Section } from '@ultimate/ext/settings/ui.tsx'
import { authLabel, openLogin } from './state.tsx'

/** One provider with a login: its name, its id, how it is configured, and Manage to change it. */
function Provider({ id, label, name }: { id: string; label: string; name: string }) {
  const ui = useUltimate()
  return (
    <li className="flex items-center gap-2 px-3 py-2">
      <span className="size-1.5 shrink-0 rounded-full bg-success" />
      <span className="shrink-0 text-[13px] text-foreground/90">{name}</span>
      <span className="min-w-0 truncate font-mono text-[11px] text-muted-foreground/70">{id}</span>
      <span className="ml-auto shrink-0 font-mono text-[11px] text-muted-foreground">{label}</span>
      <button
        aria-label={`Manage ${name}`}
        className="shrink-0 font-mono text-[11px] text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:text-foreground"
        onClick={() => openLogin(ui, id, { exact: true })}
        type="button"
      >
        Manage
      </button>
    </li>
  )
}

/** The body: the file the logins live in, Log in to a provider, then one row per provider with a login. */
export function Logins() {
  const models = useModels()
  const ui = useUltimate()
  const providers = (models?.providers ?? []).flatMap((provider) => {
    const label = authLabel(provider)
    return label === undefined ? [] : [{ id: provider.id, label, name: provider.name }]
  })
  return (
    <div>
      <div className="flex items-center gap-2 px-3 pb-2">
        <p className="min-w-0 flex-1 text-[12px] leading-snug text-muted-foreground">
          Subscriptions and API keys, shared with pi in{' '}
          <span className="font-mono">~/.pi/agent/auth.json</span>.
        </p>
        <Button
          className="h-7 shrink-0 gap-1.5 px-2 font-mono text-[11px]"
          onClick={() => openLogin(ui)}
          size="sm"
          variant="outline"
        >
          <LogInIcon className="size-3.5" />
          Log in to a provider
        </Button>
      </div>
      <ul>
        {providers.map((provider) => (
          <Provider key={provider.id} {...provider} />
        ))}
      </ul>
    </div>
  )
}

/** What the section is: its title, how many logins there are, and the body that lists and changes them. */
export function useLoginsSection(): Section {
  const models = useModels()
  const logins = models?.providers.filter((provider) => authLabel(provider) !== undefined).length
  return {
    id: 'models',
    title: 'Models & logins',
    ...(logins === undefined ? {} : { summary: `${logins} ${logins === 1 ? 'login' : 'logins'}` }),
    body: Logins,
  }
}
