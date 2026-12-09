export function Wordmark() {
  return (
    <span className="flex items-center gap-2.5">
      <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden>
        <path
          d="M3 14.5C3 8.7 7.6 4 13 4s10 4.7 10 10.5c0 4.7-4.5 7.5-10 7.5S3 19.2 3 14.5Z"
          stroke="#78917b"
          strokeWidth="1.75"
        />
        <path d="M8 14.5c1.4 2 3.2 3 5 3s3.6-1 5-3" stroke="#4f6a54" strokeWidth="1.75" strokeLinecap="round" />
      </svg>
      <span className="font-serif text-xl font-semibold tracking-wide">MOODIFY</span>
    </span>
  )
}
