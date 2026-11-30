interface ClaudeResponse {
  status: (code: number) => { json: (body: unknown) => void };
}

export default function handler(_req: unknown, res: ClaudeResponse): void {
  res.status(503).json({
    available: false,
    message: 'Claude Code runs on your computer. Open A.R.V.I.S. with npm run dev after claude login.',
  });
}
