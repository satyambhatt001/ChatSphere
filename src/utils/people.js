// How to show a person: their name, or their email / phone for older data
export const labelOf = (u) => u?.name || u?.email || u?.phone || 'Someone'

export const firstNameOf = (u) => {
    const label = labelOf(u)
    return label.includes('@') ? label.split('@')[ 0 ] : label.split(' ')[ 0 ]
}

// The private contact detail, for the person themselves or their contacts
export const contactOf = (u) => u?.email || u?.phone || ''
