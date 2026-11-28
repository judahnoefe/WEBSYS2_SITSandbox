@extends('layouts.app')

@section('title', 'SIT Sandbox — Community Bulletin Board')

@section('content')
    <section class="container hero">
        <div class="hero-copy">
            <p class="eyebrow">A forum for our department</p>
            <h1>Better conversations start here.</h1>
            <p>
                A shared space for University of Baguio SIT students and faculty to raise
                concerns, exchange ideas, and keep up with their community.
            </p>
            <div class="status-note">
                <span class="status-dot" aria-hidden="true"></span>
                A new web home for the SIT community
            </div>
        </div>

        <aside class="campus-card" aria-labelledby="campus-heading">
            <p class="card-label">Made for our community</p>
            <h2 id="campus-heading">University of Baguio</h2>
            <p>
                A department-focused public forum for students and faculty in the
                School of Information Technology.
            </p>
            <div class="program-list" aria-label="Supported programs">
                <span>BSIT</span>
                <span>BSCS</span>
                <span>BSCoE</span>
                <span>ACT-SDE</span>
                <span>ACT-SM</span>
            </div>
        </aside>
    </section>

    <section class="board-section" id="board" aria-labelledby="board-heading">
        <div class="container">
            <div class="section-heading">
                <div>
                    <p class="eyebrow">Community feed</p>
                    <h2 id="board-heading">The public board</h2>
                </div>
                <p class="section-description">
                    A place for useful questions, thoughtful feedback, and updates from across SIT.
                </p>
            </div>

            <div class="empty-state">
                <div class="empty-icon" aria-hidden="true">+</div>
                <h3>The board is getting ready</h3>
                <p>
                    This first version sets up the Laravel and Blade foundation.
                    Accounts and community posts will be added in the next stage.
                </p>
            </div>
        </div>
    </section>

    <section class="container about-section" id="about" aria-labelledby="about-heading">
        <p class="eyebrow">Our purpose</p>
        <h2 id="about-heading">One department, a more connected community.</h2>
        <div class="principles">
            <article class="principle">
                <h3>Department focused</h3>
                <p>Keep academic discussions and campus information relevant to the SIT community.</p>
            </article>
            <article class="principle">
                <h3>Constructive feedback</h3>
                <p>Make room for students to share concerns and ideas in a respectful forum.</p>
            </article>
            <article class="principle">
                <h3>Thoughtful moderation</h3>
                <p>Build toward a transparent space supported by clear community standards.</p>
            </article>
        </div>
    </section>
@endsection
