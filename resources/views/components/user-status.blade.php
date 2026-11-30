@props(['user'])

<span @class([
    'rounded-full px-2.5 py-0.5 text-xs font-semibold',
    'bg-emerald-100 text-emerald-800' => $user->status === 'verified',
    'bg-amber-100 text-amber-800' => $user->status === 'suspended',
    'bg-red-100 text-red-800' => $user->status === 'banned',
])>
    @switch($user->status)
        @case('suspended') Suspended until {{ $user->suspended_until?->format('M j') }} @break
        @case('banned') Banned @break
        @default Active
    @endswitch
</span>
