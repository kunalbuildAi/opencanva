import { Bot, Check, Cloud, Copy, Cpu, Key, RefreshCw, Terminal, X, Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

interface OpenAIModalProps {
  open: boolean
  onClose: () => void
}

const STORAGE_KEY = 'opencanva-openai-key'
const DEFAULT_KEY_PREFIX = 'sk-opencanva-'

function generateRandomKey() {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  let res = DEFAULT_KEY_PREFIX
  for (let i = 0; i < 24; i++) {
    res += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return res
}

export function OpenAIModal({ open, onClose }: OpenAIModalProps) {
  const [apiKey, setApiKey] = useState<string>(() => {
    return localStorage.getItem(STORAGE_KEY) || generateRandomKey()
  })
  const [copiedKey, setCopiedKey] = useState(false)
  const [copiedUrl, setCopiedUrl] = useState(false)
  const [activeTab, setActiveTab] = useState<'curl' | 'python' | 'node' | 'cloudflare' | 'chatgpt'>('curl')
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'checking' | 'connected' | 'error'>('idle')
  const [proxyStatus, setProxyStatus] = useState<'idle' | 'checking' | 'running' | 'offline'>('idle')
  const [modelCount, setModelCount] = useState<number | null>(null)

  const baseUrl = import.meta.env.VITE_API_URL
    ? `${import.meta.env.VITE_API_URL}/v1`
    : `${window.location.protocol}//${window.location.hostname}:8787/v1`

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, apiKey)
  }, [apiKey])

  if (!open) return null

  const handleCopyKey = () => {
    navigator.clipboard.writeText(apiKey)
    setCopiedKey(true)
    toast.success('API Key copied to clipboard')
    setTimeout(() => setCopiedKey(false), 2000)
  }

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(baseUrl)
    setCopiedUrl(true)
    toast.success('Endpoint Base URL copied')
    setTimeout(() => setCopiedUrl(false), 2000)
  }

  const handleRegenerateKey = () => {
    const newKey = generateRandomKey()
    setApiKey(newKey)
    toast.info('New API Key generated')
  }

  const checkConnection = async () => {
    setConnectionStatus('checking')
    try {
      const res = await fetch(`${baseUrl}/models`)
      if (res.ok) {
        const data = await res.json()
        setConnectionStatus('connected')
        setModelCount(data.data?.length || 36)
        toast.success(`Connected! ${data.data?.length || 36} models available`)
      } else {
        setConnectionStatus('error')
        toast.error(`Server returned HTTP ${res.status}`)
      }
    } catch {
      setConnectionStatus('error')
      toast.error('Unable to reach API server. Ensure backend is running.')
    }
  }

  const checkProxy = async () => {
    setProxyStatus('checking')
    try {
      const res = await fetch('http://127.0.0.1:10531/v1/models', { signal: AbortSignal.timeout(2500) })
      if (res.ok) {
        setProxyStatus('running')
        toast.success('Local ChatGPT OAuth Proxy is ONLINE at 127.0.0.1:10531!')
      } else {
        setProxyStatus('offline')
        toast.info(`Proxy responded with HTTP ${res.status}`)
      }
    } catch {
      setProxyStatus('offline')
      toast.info('Local ChatGPT OAuth Proxy offline. Run "npx openai-oauth" to start it.')
    }
  }

  const chatgptCode = `# 🌟 OpenAI OAuth: Free AI API with your personal ChatGPT account!
# Powered by https://github.com/EvanZhouDev/openai-oauth

# 1. Start the local proxy:
npx openai-oauth@latest
# or with pnpm in this repo:
pnpm openai-oauth

# 2. Login with your ChatGPT account (Free, Plus, or Team):
npx openai-oauth login

# 3. Local OpenAI-compatible endpoint will be active:
# Base URL: http://127.0.0.1:10531/v1
# In OpenCanva Studio, select model: "GPT Image 2 (ChatGPT OAuth)"

# Or generate images via cURL directly:
curl http://127.0.0.1:10531/v1/images/generations \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "gpt-image-2",
    "prompt": "a magical glass floating island in a cosmic nebula",
    "response_format": "b64_json"
  }'`

  const curlCode = `curl ${baseUrl}/images/generations \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${apiKey}" \\
  -d '{
    "model": "z-image-turbo",
    "prompt": "a futuristic cybernetic pizza studio with neon holographic crust, 8k",
    "size": "1024x1024"
  }'`

  const pythonCode = `from openai import OpenAI

# Standard OpenAI SDK compatible!
client = OpenAI(
    base_url="${baseUrl}",
    api_key="${apiKey}"  # For free models (Hugging Face / Cloudflare), any token works!
)

response = client.images.generate(
    model="z-image-turbo",  # or "@cf/black-forest-labs/flux-1-schnell" / "gpt-image-2"
    prompt="a futuristic cybernetic pizza studio with neon holographic crust, 8k",
    size="1024x1024",
    n=1
)

image_url = response.data[0].url
print("Generated image:", image_url)`

  const nodeCode = `import OpenAI from 'openai';

// Standard OpenAI SDK
const client = new OpenAI({
  baseURL: '${baseUrl}',
  apiKey: '${apiKey}',
});

async function main() {
  const response = await client.images.generate({
    model: 'z-image-turbo',
    prompt: 'a futuristic cybernetic pizza studio with neon holographic crust, 8k',
    size: '1024x1024',
  });

  console.log('Generated image:', response.data[0].url);
}

main();`

  const cfGuide = `# Deploy OpenCanva Backend API to Cloudflare Workers

# 1. Login to Cloudflare
pnpm --filter=@z-image/api deploy

# Or using wrangler directly in apps/api:
cd apps/api
wrangler deploy

# Cloudflare Workers automatically binds:
# [ai]
# binding = "AI"
# Giving you 10,000 Free Neurons every day for @cf/black-forest-labs/flux-1-schnell!`

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-[#101015] border border-zinc-800 text-zinc-100 w-full max-w-[720px] max-h-[90vh] rounded-2xl shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-800/80 flex items-center justify-between bg-[#14141c]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-orange-500/10 border border-orange-500/20 text-orange-400 flex items-center justify-center">
              <Key className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                OpenAI-Compatible API &amp; Developer Keys
              </h2>
              <p className="text-xs text-zinc-400">
                Standard OpenAI endpoints (<code className="text-orange-400">/v1/images/generations</code>) &amp; Cloudflare Worker support
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800/50 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex flex-col gap-5">
          {/* Key and Endpoint Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* Base URL */}
            <div className="bg-[#14141c] border border-zinc-800 rounded-xl p-3.5 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Base URL (OpenAI Endpoint)
                </span>
                <button
                  onClick={checkConnection}
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-md flex items-center gap-1 transition-all ${
                    connectionStatus === 'connected'
                      ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400'
                      : 'bg-zinc-800 text-zinc-300 hover:text-white'
                  }`}
                >
                  <RefreshCw className={`w-3 h-3 ${connectionStatus === 'checking' ? 'animate-spin' : ''}`} />
                  {connectionStatus === 'connected' ? `Online (${modelCount} models)` : 'Test Ping'}
                </button>
              </div>
              <div className="flex items-center bg-[#0d0d12] border border-zinc-800 rounded-lg px-2.5 py-1.5 font-mono text-xs text-zinc-200">
                <span className="flex-1 truncate">
                  {baseUrl}
                </span>
                <button
                  onClick={handleCopyUrl}
                  className="p-1 text-zinc-400 hover:text-white transition-colors"
                  title="Copy Base URL"
                >
                  {copiedUrl ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* API Key */}
            <div className="bg-[#14141c] border border-zinc-800 rounded-xl p-3.5 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  OpenAI Compatible API Key
                </span>
                <button
                  onClick={handleRegenerateKey}
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition-colors"
                  title="Generate new key"
                >
                  Regenerate
                </button>
              </div>
              <div className="flex items-center bg-[#0d0d12] border border-zinc-800 rounded-lg px-2.5 py-1.5 font-mono text-xs text-zinc-200">
                <input
                  type="text"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  className="flex-1 bg-transparent border-none outline-none font-inherit text-inherit"
                />
                <button
                  onClick={handleCopyKey}
                  className="p-1 text-zinc-400 hover:text-white transition-colors"
                  title="Copy API Key"
                >
                  {copiedKey ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {/* Provider Tokens Hint Banner */}
          <div className="p-3.5 rounded-xl bg-orange-950/20 border border-orange-500/30 text-xs text-orange-200 leading-relaxed">
            <strong className="text-orange-300">💡 Free AI Image Generation:</strong> Hugging Face Gradio Spaces (<code>z-image-turbo</code>, <code>flux-1-schnell</code>) and Cloudflare Workers AI are <strong>free and require NO token</strong> (any Bearer key works).
            For custom upstream accounts, pass prefixed keys: <code>Bearer cf:&lt;token&gt;</code>, <code>Bearer hf:&lt;token&gt;</code>, or <code>Bearer gitee:&lt;token&gt;</code>.
          </div>

          {/* Code Integration Tabs */}
          <div>
            <div className="flex gap-2 mb-2.5 flex-wrap">
              {(
                [
                  { id: 'curl', label: 'cURL', icon: Terminal },
                  { id: 'python', label: 'Python (OpenAI SDK)', icon: Cpu },
                  { id: 'node', label: 'Node.js / TS', icon: Zap },
                  { id: 'cloudflare', label: 'Cloudflare Worker', icon: Cloud },
                  { id: 'chatgpt', label: 'ChatGPT OAuth', icon: Bot },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon
                const isActive = activeTab === tab.id
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                      isActive
                        ? 'border-orange-500/40 bg-orange-500/10 text-orange-300 shadow-[0_0_12px_rgba(249,115,22,0.15)]'
                        : 'border-zinc-800 bg-[#14141c] text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                )
              })}
            </div>

            {activeTab === 'chatgpt' && (
              <div className={`mb-3 p-2.5 rounded-xl border flex items-center justify-between text-xs ${
                proxyStatus === 'running'
                  ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-300'
                  : 'bg-zinc-900/60 border-zinc-800 text-zinc-300'
              }`}>
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2 h-2 rounded-full ${proxyStatus === 'running' ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-500'}`}
                  />
                  <span>
                    Local Proxy (<code>127.0.0.1:10531</code>):{' '}
                    <strong className={proxyStatus === 'running' ? 'text-emerald-400' : 'text-zinc-400'}>
                      {proxyStatus === 'running' ? 'ONLINE' : proxyStatus === 'checking' ? 'Checking...' : 'Not detected'}
                    </strong>
                  </span>
                </div>
                <button
                  onClick={checkProxy}
                  className="text-xs font-semibold px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-white transition-colors"
                >
                  Test Connection
                </button>
              </div>
            )}

            <div className="bg-[#09090e] rounded-xl p-4 relative text-zinc-300 text-xs font-mono border border-zinc-800/80 overflow-x-auto">
              <button
                onClick={() => {
                  const text =
                    activeTab === 'curl'
                      ? curlCode
                      : activeTab === 'python'
                        ? pythonCode
                        : activeTab === 'node'
                          ? nodeCode
                          : activeTab === 'chatgpt'
                            ? chatgptCode
                            : cfGuide
                  navigator.clipboard.writeText(text)
                  toast.success('Snippet copied to clipboard')
                }}
                className="absolute top-3 right-3 px-2 py-1 rounded-md bg-zinc-800/80 hover:bg-zinc-700 border border-zinc-700/60 text-zinc-200 text-xs flex items-center gap-1.5 transition-all"
              >
                <Copy className="w-3.5 h-3.5 text-orange-400" />
                <span>Copy</span>
              </button>
              <pre className="m-0 whitespace-pre-wrap break-words leading-relaxed">
                {activeTab === 'curl' && curlCode}
                {activeTab === 'python' && pythonCode}
                {activeTab === 'node' && nodeCode}
                {activeTab === 'cloudflare' && cfGuide}
                {activeTab === 'chatgpt' && chatgptCode}
              </pre>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-zinc-800/80 flex items-center justify-between bg-[#14141c] text-xs text-zinc-400">
          <span>Use in LangChain, LlamaIndex, Next.js, or any OpenAI-compatible client.</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white font-semibold text-xs transition-colors shadow-sm"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
