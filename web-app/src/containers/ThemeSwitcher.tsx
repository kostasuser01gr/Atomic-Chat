import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { toast } from 'sonner'
import { copyToClipboard } from '@/lib/clipboard'
import { serializeInterfaceTokens } from '@/lib/interface-design-tokens'
import { ACCENT_COLORS, useInterfaceSettings } from '@/hooks/useInterfaceSettings'
import { useTheme } from '@/hooks/useTheme'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/react-i18next-compat'
import { ChevronsUpDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'

export function ThemeSwitcher({
  renderAsRadio = false,
}: {
  renderAsRadio?: boolean
}) {
  const { t } = useTranslation()

  const themeOptions = [
    { value: 'dark', label: t('common:dark') },
    { value: 'light', label: t('common:light') },
    { value: 'auto', label: t('common:system') },
  ]

  const { setTheme, activeTheme } = useTheme()

  const copyInterfaceTokens = async () => {
    const { fontSize, accentColor } = useInterfaceSettings.getState()
    const { isDark } = useTheme.getState()
    const preset = ACCENT_COLORS.find((entry) => entry.value === accentColor)
    const sidebar = preset?.sidebar[isDark ? 'dark' : 'light']
    const data = sidebar ? serializeInterfaceTokens(fontSize, sidebar) : null

    if (data && await copyToClipboard(data)) {
      toast.success(t('common:interfaceTokensCopied'))
    } else {
      toast.error(t('common:interfaceTokensCopyFailed'))
    }
  }

  if (renderAsRadio) {
    return (
      <RadioGroup
        value={activeTheme}
        onValueChange={(value) => setTheme(value as 'auto' | 'light' | 'dark')}
        className="grid grid-cols-1 gap-3"
      >
        {themeOptions.map((item) => (
          <Label
            key={item.value}
            htmlFor={item.value}
            className="cursor-pointer [&:has([data-state=checked])>div]:border-primary [&:has([data-state=checked])>div]:bg-primary/5"
          >
            <Card className="w-full border transition-colors shadow-none">
              <CardContent className="flex flex-row items-center justify-start gap-4 p-4">
                <RadioGroupItem value={item.value} id={item.value} />
                <span className="text-sm font-medium">{item.label}</span>
              </CardContent>
            </Card>
          </Label>
        ))}
      </RadioGroup>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="w-full justify-between" title={t('common:editTheme')}>
          {themeOptions.find(
            (item: { value: string; label: string }) => item.value === activeTheme
          )?.label || t('common:auto')}
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground ml-2" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {themeOptions.map((item) => (
          <DropdownMenuItem
            key={item.value}
            className={cn(
              'cursor-pointer my-0.5',
              activeTheme === item.value && 'bg-secondary-foreground/8'
            )}
            onClick={() => setTheme(item.value as 'auto' | 'light' | 'dark')}
          >
            {item.label}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void copyInterfaceTokens()}>
          {t('common:copyInterfaceTokens')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
