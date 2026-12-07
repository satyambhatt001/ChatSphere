// How to show a person: their name, or their email for older data
export const labelOf = (u) => u?.name || u?.email || 'Someone'

export const firstNameOf = (u) => {
    const label = labelOf(u)
    return label.includes('@') ? label.split('@')[ 0 ] : label.split(' ')[ 0 ]
}
