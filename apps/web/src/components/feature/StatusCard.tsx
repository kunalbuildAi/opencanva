import { useTranslation } from 'react-i18next'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'

interface StatusCardProps {
  status: string
}

export function StatusCard({ status }: StatusCardProps) {
  const { t } = useTranslation()
  return (
    <Card className="bg-zinc-900/60 backdrop-blur-xl border-zinc-800/80 shadow-lg">
      <CardHeader className="py-2.5 px-4 border-b border-zinc-800/60 flex flex-row items-center justify-between">
        <CardTitle className="text-zinc-400 text-xs font-medium flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>{t('status.title')}</span>
        </CardTitle>
        <span className="text-[10px] text-zinc-500 font-mono">Live Telemetry</span>
      </CardHeader>
      <CardContent className="p-3">
        <ScrollArea className="h-24 w-full rounded-lg border border-zinc-800/80 bg-zinc-950/90 p-2.5">
          <pre className="text-xs text-zinc-400 whitespace-pre-wrap font-mono leading-relaxed">{status}</pre>
        </ScrollArea>
      </CardContent>
    </Card>
  )
}
