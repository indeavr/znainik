export interface GcSession {
  user: {
    id: string
    email: string
    name: string
    image: string | null
    /** Shows the admin's buttons; the Azaira API decides what they may do. */
    isAdmin: boolean
  }
}
