import React from 'react'
import Logo from './Logo'

// A project at the centre, collaborators on the rings, the AI in saffron.
const Orbit = () => (
    <svg viewBox="0 0 420 420" className="h-auto w-full max-w-[420px]" role="img"
        aria-label="Teammates and the AI assistant orbiting a shared project">
        <g className="orbit-ring delay-2">
            <circle cx="210" cy="210" r="190" fill="none" stroke="#3A4373" strokeWidth="1" />
            <circle cx="62" cy="91" r="15" fill="#B5647A" />
            <text x="62" y="96" textAnchor="middle" fontSize="12" fontWeight="600" fill="#fff" fontFamily="Figtree, system-ui, sans-serif">RK</text>
            <circle cx="383" cy="290" r="9" fill="#4F7FA8" />
        </g>
        <g className="orbit-ring delay-1">
            <circle cx="210" cy="210" r="132" fill="none" stroke="#4A5486" strokeWidth="1" strokeDasharray="2 6" />
            <circle cx="324" cy="144" r="22" fill="#F2A93B" />
            <text x="324" y="150" textAnchor="middle" fontSize="15" fontWeight="700" fill="#1A2140" fontFamily="Figtree, system-ui, sans-serif">@ai</text>
            <circle cx="108" cy="295" r="17" fill="#3E8F86" />
            <text x="108" y="300" textAnchor="middle" fontSize="12" fontWeight="600" fill="#fff" fontFamily="Figtree, system-ui, sans-serif">AM</text>
        </g>
        <g className="orbit-ring">
            <circle cx="210" cy="210" r="74" fill="none" stroke="#5A6498" strokeWidth="1" />
            <circle cx="262" cy="263" r="13" fill="#7A6AB8" />
            <text x="262" y="267" textAnchor="middle" fontSize="11" fontWeight="600" fill="#fff" fontFamily="Figtree, system-ui, sans-serif">SB</text>
        </g>
        <circle cx="210" cy="210" r="38" fill="#FFFFFF" />
        <path d="M197 203h26M197 211h18M197 219h22" stroke="#1A2140" strokeWidth="3" strokeLinecap="round" />
    </svg>
)

const AuthLayout = ({ title, subtitle, children }) => (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-ink p-12 lg:flex">
            <Logo light />
            <div className="flex justify-center py-6">
                <Orbit />
            </div>
            <p className="max-w-sm font-display text-3xl font-bold leading-tight text-white">
                Talk it through with your team. Ask @ai to write the code.
            </p>
        </aside>

        <main className="flex items-center justify-center bg-sky px-6 py-12">
            <div className="w-full max-w-sm">
                <div className="mb-10 lg:hidden"><Logo /></div>
                <h1 className="text-4xl font-extrabold text-ink">{title}</h1>
                <p className="mt-2 text-mist">{subtitle}</p>
                <div className="mt-8">{children}</div>
            </div>
        </main>
    </div>
)

export default AuthLayout
