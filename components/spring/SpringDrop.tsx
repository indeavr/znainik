/** A single drop of spring water, used as the full stop after „Извор“. */
export function SpringDrop() {
  return (
    <svg
      className='iz-drop'
      viewBox='0 0 24 32'
      aria-hidden='true'
      focusable='false'
    >
      <path d='M12 1.5C12 1.5 3 13.4 3 20.4a9 9 0 0 0 18 0C21 13.4 12 1.5 12 1.5Z' />
      <path
        className='iz-drop-shine'
        d='M8.2 19.6c0-2.5 1.3-5.3 2.6-7.4'
        fill='none'
        strokeLinecap='round'
      />
    </svg>
  )
}
