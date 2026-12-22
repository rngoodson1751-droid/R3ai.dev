---
title: I designed our new office before moving a single desk
date: 2026-12-22
section: work
topics: Using AI, Office work
summary: Bethany and I may move into one big empty room upstairs. Four phone photos, a tape measure and Claude turned it into a 3D planner, photo-quality pictures and a floor plan a contractor can price.
---

There's a big empty room upstairs. Beige walls, gray carpet, two orange wood columns. Bethany, our Assistant Transit Manager, and I are thinking about moving into it together.

{{photo /posts/office-before.jpg The room as it is today.}}

The problem is the usual one. We work together all day, so we want to share a space. We also both take calls that need a closed door. The usual answer is a cubicle panel down the middle, and I didn't want that.

So I sent Claude four photos and a short phone video, and asked it to build me a 3D model.

{{photo /office-planner/photos/hero.jpg The same room, as it could be. This is a computer rendering, not a photograph.}}

## The first version was wrong, and that was fine

Claude guessed the size of the room by counting ceiling tiles in my photos. It came up with 40 by 24 feet. I eyeballed it at 35 by 25. Then I got out a tape measure, and the room is 28 by 22.

We were both wrong, and by a lot. Every idea that fit so nicely in the bigger room had to be reworked for the real one. **The tape measure is still the most important tool in this story.** AI is a fast designer. It's not a surveyor.

## Three ideas instead of one

I asked for something creative, with privacy, a shared table and no cubicles. I got three concepts I could flip between:

- **Window pods.** Each of us at a window with an oak slat screen between us.
- **Bookends.** A desk at each end of the room and a round table in the bright middle.
- **Glass studios.** Two private rooms with frosted glass to the ceiling, and a lounge between them.

The glass studios won. It's the only one of the three with real sound privacy.

What I liked most is that I could argue with it. I dragged the furniture around, sent back a screenshot of how I wanted it, and the next version started from my layout. You can sit in either chair and look around, and the page tells you whether we can see each other.

## Making it look real

Then I got greedy and asked for it to look like a photograph.

Claude moved the whole room into a program that works out how light actually bounces around a space, the same kind of tool architects use. The seven pictures took about 50 minutes to draw. The view out the windows comes from one of my own photos.

{{photo /office-planner/photos/robert.jpg My office: teal walls and a walnut desk.}}

I asked for teal walls and paintings in the style of Leonid Afremov, whose rainy streets look like they were lit from the inside. Bethany's side is lavender, with storybook art.

{{photo /office-planner/photos/bethany.jpg Bethany's office: lavender walls and an oak desk.}}

All six paintings are originals made for this room. I had asked for Disney-themed ones for Bethany. Claude wouldn't draw actual Disney characters, since those belong to somebody, so she got a castle in the clouds, a mushroom village and hot air balloons instead. I think she came out ahead.

## The part that saves real money

Pretty pictures don't get a wall built. So the last piece is a two-page PDF: a floor plan drawn to scale with every measurement on it, and a numbered list of the work to price. Glass by the foot, doors, paint colors, lighting, air and sprinklers for each new room.

That means any contractor can price the same job, line by line, instead of guessing at what I meant.

## What it can't do

- **It isn't a building plan.** Nobody has checked it against the building code. Glass rooms to the ceiling raise real questions about sprinklers and air, and those go to people who are licensed to answer them.
- **It doesn't know what anything costs.** The planner's cost ratings are a rough comparison, not a quote.
- **Some of it is still a guess.** I haven't measured the ceiling height, so the plan says so and asks the contractor to check.

Nothing is built yet. The next step is a price. But I've already sat in my new office, looked out the window and moved the couch twice, and it hasn't cost a thing.

[Try the planner yourself](/office-planner/). Move our furniture. We won't mind.

## Try it on your own room

You don't need anything special for this. Take a photo of each wall, measure the room, and paste this into the AI you use:

```prompt
I want to redesign a room. I've attached photos of each wall. The room is [length] by [width], with [ceiling height] ceilings. The windows are [sizes and distance from the nearest corner]. The doors are [sizes and distance from the nearest corner].

The room is for [who uses it and what they do there]. The most important things are [privacy, storage, seating, light].

Build me a simple 3D page where I can look around the room, move the furniture and compare three different layouts. Tell me which measurements you had to guess so I can go check them.
```
