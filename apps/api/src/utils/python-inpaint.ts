import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

function resolvePythonBinary(): string {
  // Check known virtual environments with OpenCV installed
  const candidates = [
    'C:\\Users\\ks209\\AppData\\Local\\hermes\\hermes-agent\\venv\\Scripts\\python.exe',
    process.env.PYTHON_PATH,
    'python',
    'python3',
  ].filter(Boolean) as string[]

  for (const bin of candidates) {
    if (path.isAbsolute(bin) && fs.existsSync(bin)) {
      return bin
    }
  }
  return 'python'
}

function resolveScriptPath(): string {
  const candidates = [
    path.resolve(process.cwd(), 'scripts', 'inpaint.py'),
    path.resolve(process.cwd(), '..', '..', 'scripts', 'inpaint.py'),
    'C:\\Users\\ks209\\Downloads\\pixza backend\\scripts\\inpaint.py',
  ]
  for (const c of candidates) {
    if (fs.existsSync(c)) return c
  }
  return 'C:\\Users\\ks209\\Downloads\\pixza backend\\scripts\\inpaint.py'
}

export interface PythonInpaintResult {
  success: boolean
  url?: string
  error?: string
}

/**
 * Execute Python OpenCV Inpainting script via STDIN/STDOUT stream.
 */
export async function runPythonInpaint(
  imageUrl: string,
  maskUrl: string,
  radius = 5,
  method = 'telea'
): Promise<PythonInpaintResult> {
  return new Promise((resolve) => {
    try {
      const scriptPath = resolveScriptPath()
      if (!fs.existsSync(scriptPath)) {
        resolve({ success: false, error: `Inpaint script not found at ${scriptPath}` })
        return
      }

      const pythonBin = resolvePythonBinary()
      const proc = spawn(pythonBin, [scriptPath, '--stdin'])

      let stdoutData = ''
      let stderrData = ''

      proc.stdout.on('data', (chunk) => {
        stdoutData += chunk.toString()
      })

      proc.stderr.on('data', (chunk) => {
        stderrData += chunk.toString()
      })

      proc.on('close', (code) => {
        if (code !== 0) {
          resolve({
            success: false,
            error: stderrData || `Python inpaint exited with code ${code}`,
          })
          return
        }

        try {
          const res = JSON.parse(stdoutData.trim()) as PythonInpaintResult
          resolve(res)
        } catch {
          resolve({
            success: false,
            error: stdoutData || stderrData || 'Failed to parse Python inpaint output',
          })
        }
      })

      proc.on('error', (err) => {
        resolve({ success: false, error: err.message })
      })

      // Write payload into stdin
      proc.stdin.write(
        JSON.stringify({
          image: imageUrl,
          mask: maskUrl,
          radius,
          method,
        })
      )
      proc.stdin.end()
    } catch (err: any) {
      resolve({ success: false, error: err?.message || 'Error executing Python inpaint' })
    }
  })
}
