// The one thing in the onboarding sheet that actually changes as new formats
// get added or retired: the recurring shows currently being cast. Update this
// array whenever that changes - OnboardingModal.jsx renders it directly, so
// nothing else needs to change alongside it. Each format has its own, more
// detailed cast/guest guide that selected participants get separately; this
// is just the one-line version so applicants know what they're applying for.
export const CURRENT_CASTING_TOPICS = [
    // Paused for now - commented out, not deleted, so it's easy to bring
    // back.
    // {
    //     name: 'Rank & Match',
    //     blurb: 'A panel ranks your stuff (playlists, outfits, screenshots) anonymously, then tries to guess whose is whose.',
    // },
    {
        name: 'Daily Dilemma',
        blurb: 'A debate show - you hear a messy, relatable situation where nobody is completely innocent, and argue out who was wrong.',
    },
    {
        name: 'My Canon Event',
        blurb: 'A storytelling game - claim a shared experience with your own version of it, or steal it with a better one.',
    },
    {
        name: 'Back of the Class',
        blurb: 'A classroom show - one of you teaches a lesson, the rest react, push back, and get called out.',
    },
    {
        name: 'Cupid or Dupid',
        blurb: 'A secret compliment-writer and a secret roast-writer, and everyone guessing who wrote what about them.',
    },
    // Paused for now - commented out, not deleted, so it's easy to bring
    // back.
    // {
    //     name: 'Everyone Is a Main Character',
    //     blurb: "A satirical interview where you're treated like an A-list celebrity, no matter what you've actually done.",
    // },
    {
        name: 'Dictator Rules',
        blurb: "You secretly write the rules you'd enforce as a dictator, then the table argues them and guesses who wrote what.",
    },
]

// Matches the @bulfighter.exe handle already used for Instagram/Snapchat
// (see socialLinks in constants/index.js) - kept here rather than repeated
// inline in OnboardingModal.jsx so it only needs updating in one place.
export const ONBOARDING_CONTACT_EMAIL = 'bulfighter.exe@gmail.com'
