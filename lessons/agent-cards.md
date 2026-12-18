---
title: An agent's business card
summary: An agent card says what an agent can do and where to reach it. Write one, fetch one, discover several, and pick agents by skill.
minutes: 10
level: Intermediate
concepts: A2A, agent card, skills, discovery, well-known address
---

In the lesson "A team of agents" the specialists were functions inside one program. You wrote the orchestrator, you wrote the researcher, and the orchestrator called the researcher by its name. That stops working when a specialist is a separate **service**: a program that runs somewhere else, at an address of its own, perhaps built by another team in another language. Your orchestrator cannot import it. Before it can use it, it needs three answers: which agents are there, what can each one do, and how is work sent to it?

**A2A**, short for Agent2Agent, is an open protocol that gives those answers. A protocol is an agreement on the form of messages, so that programs that have never met can talk to each other. A2A was introduced by Google in 2025 and has since been given to the Linux Foundation. This track builds its ideas small and in one process. The real protocol has more fields and more states than you will see here, but the shape is the same.

The first idea is the **Agent Card**: a JSON document that an agent publishes about itself, like a business card. It holds the agent's name, a description, its address (`url`), its capabilities and its **skills**: the things it can do. By convention the card is served at the path `/.well-known/agent-card.json` under the agent's address. Whoever knows the address knows where the card is.

The example of this track is a trip assistant. Three teams each run one agent: a weather agent, a destination expert that knows what to see and eat, and a packing adviser. In this lesson no work is sent yet. You write a card, fetch one, discover all the agents on a list of addresses, and pick agents by skill.

There is no real network in your browser. The setup has a dictionary, `PAGES`, from addresses to the text served there, and a function `http_get(url)` that looks an address up and raises a `ConnectionError` when nothing answers. A real client sends an HTTP request at that line and gets the same JSON text back. Nothing else in your code changes.

```python setup
import json

WELL_KNOWN = "/.well-known/agent-card.json"

WEATHER = "https://weather.trips.example"
GUIDE = "https://guide.trips.example"
PACKING = "https://packing.trips.example"
HOTELS = "https://hotels.trips.example"

def make_card(name, url, description, skills):
    """A card. `skills` is a list of (id, name, description, tags, example)."""
    return {
        "name": name,
        "description": description,
        "url": url,
        "version": "1.0.0",
        "capabilities": {"streaming": False},
        "skills": [
            {"id": skill_id, "name": skill, "description": text, "tags": tags, "examples": [example]}
            for skill_id, skill, text, tags, example in skills
        ],
    }

# The cards that the three teams have published.
PUBLISHED = [
    make_card("Weather agent", WEATHER, "Gives the weather forecast for a city.", [
        ("forecast", "Weather forecast", "Sky, temperatures and chance of rain for the coming weekend.",
         ["weather", "forecast"], "What is the weather in Lisbon this weekend?"),
    ]),
    make_card("Destination expert", GUIDE, "Knows what to see and what to eat in a city.", [
        ("sights", "Things to see", "The sights of a city that are worth a visit.",
         ["sights", "city"], "What is there to see in Lisbon?"),
        ("local-food", "Local food", "Dishes a visitor to a city should try.",
         ["food", "city"], "What should I eat in Vienna?"),
    ]),
    make_card("Packing adviser", PACKING, "Advises what to pack for a trip. Works best with the weather forecast in the request.", [
        ("packing-list", "Packing list", "Clothes and other things to pack for given weather.",
         ["packing", "clothes"], "What should I pack for 15 to 24 degrees and sun?"),
    ]),
]

# The network of this lesson: what is served at each address, as JSON text.
# Nothing is served at HOTELS: that agent does not answer.
PAGES = {card["url"] + WELL_KNOWN: json.dumps(card) for card in PUBLISHED}

def http_get(url):
    """A stand-in for an HTTP GET request: the text served at `url`."""
    if url not in PAGES:
        raise ConnectionError(f"no answer from {url}")
    return PAGES[url]

ADDRESSES = [WEATHER, GUIDE, HOTELS, PACKING]
```

## step: write-a-card

This is the card of the weather agent, as the weather team wrote it:

```text
{
  "name": "Weather agent",
  "description": "Gives the weather forecast for a city.",
  "url": "https://weather.trips.example",
  "version": "1.0.0",
  "capabilities": {"streaming": false},
  "skills": [
    {
      "id": "forecast",
      "name": "Weather forecast",
      "description": "Sky, temperatures and chance of rain for the coming weekend.",
      "tags": ["weather", "forecast"],
      "examples": ["What is the weather in Lisbon this weekend?"]
    }
  ]
}
```

`name`, `description` and `url` say who the agent is and where it lives. `version` is the version of the agent itself, which its team raises when the agent changes. `capabilities` says which optional parts of the protocol it supports, such as sending an answer piece by piece (streaming). `skills` is a list, because an agent can offer several. Each skill has an `id`, a `name` and a `description`, a list of `tags` (keywords to search by) and a list of `examples`: requests the skill is meant for.

Your trip assistant will be an agent too, and other agents may want to send it work. Write its card as a Python dictionary. Fill the four gaps:

- its `url` is `"https://planner.trips.example"`;
- its one skill has the id `"plan-trip"`;
- the skill's tags are a list of words. Put `"trip"` in it, and any others you like;
- the skill's examples are a list with at least one request, such as "Should I visit Lisbon this weekend?".

`json.dumps(card, indent=2)` turns the dictionary into the JSON text that would be served.

```python starter
card = {
    "name": "Trip planner",
    "description": "Answers questions about a city trip: weather, sights and what to pack.",
    "url": ...,
    "version": "1.0.0",
    "capabilities": {"streaming": False},
    "skills": [
        {
            "id": ...,
            "name": "Plan a trip",
            "description": "Collects what specialist agents know about a city and puts it together.",
            "tags": ...,
            "examples": ...,
        },
    ],
}
print(json.dumps(card, indent=2))
```

```python solution
card = {
    "name": "Trip planner",
    "description": "Answers questions about a city trip: weather, sights and what to pack.",
    "url": "https://planner.trips.example",
    "version": "1.0.0",
    "capabilities": {"streaming": False},
    "skills": [
        {
            "id": "plan-trip",
            "name": "Plan a trip",
            "description": "Collects what specialist agents know about a city and puts it together.",
            "tags": ["trip", "planning"],
            "examples": ["Should I visit Lisbon this weekend?"],
        },
    ],
}
print(json.dumps(card, indent=2))
```

```python check
_need("card")
assert isinstance(card, dict), "`card` should be a dictionary, as in the starter."
_missing = [_k for _k in ["name", "description", "url", "skills"] if _k not in card]
assert not _missing, f"The card has no {_missing}. Keep every key of the starter."
assert card["url"] == "https://planner.trips.example", "The card's `\"url\"` should be the planner's address, as text: `\"url\": \"https://planner.trips.example\"`."
assert isinstance(card["skills"], list) and len(card["skills"]) >= 1 and all(isinstance(_s, dict) for _s in card["skills"]), "`\"skills\"` should be a list of dictionaries, one per skill, as in the starter."
_s = card["skills"][0]
assert _s.get("id") == "plan-trip", "The skill's `\"id\"` should be the text `\"plan-trip\"`."
assert isinstance(_s.get("tags"), list) and all(isinstance(_t, str) for _t in _s["tags"]), "The skill's `\"tags\"` should be a list of words, in square brackets: `\"tags\": [\"trip\", \"planning\"]`."
assert "trip" in _s["tags"], "Put the word `\"trip\"` among the skill's tags: `\"tags\": [\"trip\", \"planning\"]`."
assert isinstance(_s.get("examples"), list) and len(_s["examples"]) >= 1, "The skill's `\"examples\"` should be a list with at least one request: `\"examples\": [\"Should I visit Lisbon this weekend?\"]`."
assert all(isinstance(_e, str) and _e.strip() for _e in _s["examples"]), "Every example should be a request as text, such as `\"Should I visit Lisbon this weekend?\"`."
try:
    _text = json.dumps(card)
except Exception:
    _text = None
assert _text is not None, "A card has to be JSON: only dictionaries, lists, text, numbers, `True`, `False` and `None` may be in it."
```

- hint: The address and the id are text in quotes. The tags and the examples are lists: square brackets around texts in quotes.
- hint: `"url": "https://planner.trips.example"`, `"id": "plan-trip"`, `"tags": ["trip", "planning"]` and `"examples": ["Should I visit Lisbon this weekend?"]`

> success: That is a complete card. Python's `False` became JSON's `false` on the way out, and nothing else changed: a card is plain data, so any program in any language can read it.

## step: fetch-a-card

The other teams have published their cards already. To read one, a client needs only the agent's address. The card is at the address followed by the well-known path, which the setup has as `WELL_KNOWN`:

```text
https://weather.trips.example/.well-known/agent-card.json
```

Write `fetch_card(address)`. It asks `http_get` for that URL, gets JSON text back, and turns the text into a dictionary with `json.loads`.

For an address where nothing answers, `http_get` raises a `ConnectionError`. Leave that alone for now: the next step deals with it.

```python starter
def fetch_card(address):
    text = http_get(...)
    return ...

weather_card = fetch_card(WEATHER)
print(weather_card["name"], "|", weather_card["description"])
for skill in weather_card["skills"]:
    print("skill:", skill["id"], skill["tags"], skill["examples"])
```

```python solution
def fetch_card(address):
    text = http_get(address + WELL_KNOWN)
    return json.loads(text)

weather_card = fetch_card(WEATHER)
print(weather_card["name"], "|", weather_card["description"])
for skill in weather_card["skills"]:
    print("skill:", skill["id"], skill["tags"], skill["examples"])
```

```python check
_need("fetch_card", "weather_card")
assert callable(fetch_card), "`fetch_card` should be a function: `def fetch_card(address):`."
_urls = []
_real = http_get
def http_get(url):
    _urls.append(url)
    return _real(url)
try:
    _c = fetch_card(GUIDE)
except Exception as _e:
    _c = _e
try:
    fetch_card(HOTELS)
    _down = "nothing"
except ConnectionError:
    _down = "ConnectionError"
except Exception as _e:
    _down = repr(_e)
finally:
    http_get = _real
assert _urls[:1] == [GUIDE + WELL_KNOWN], f"`fetch_card(address)` should ask for the address followed by the well-known path: `http_get(address + WELL_KNOWN)`. For the destination expert it asked for {_urls[:1]}."
assert not isinstance(_c, Exception), f"`fetch_card` stopped with an error: {_c!r}."
assert not isinstance(_c, str), "`fetch_card` returned the JSON text. Turn it into a dictionary: `return json.loads(text)`."
assert isinstance(_c, dict) and _c == json.loads(PAGES[GUIDE + WELL_KNOWN]), "`fetch_card` should return the card served at the address, as a dictionary: `return json.loads(text)`."
assert _down == "ConnectionError", f"For an address that does not answer, let the `ConnectionError` of `http_get` pass. Do not catch it in `fetch_card`. Got: {_down}."
assert weather_card == json.loads(PAGES[WEATHER + WELL_KNOWN]), "Keep the starter's line `weather_card = fetch_card(WEATHER)`."
```

- hint: The URL is two strings joined with `+`: the address and `WELL_KNOWN`. What comes back is text, and `json.loads` reads it.
- hint: `text = http_get(address + WELL_KNOWN)` and `return json.loads(text)`

> success: One address in, one card out. You now know that the weather agent has a skill called `forecast`, what it is for and what a request to it looks like, and you have not spoken to the weather team.

## step: discover

**Discovery** is finding out which agents there are. The simplest kind starts from a list of addresses, kept in a configuration file or handed out by a registry, and fetches the card at each one. `ADDRESSES` in the setup is such a list, with four entries.

One of the four does not answer: the hotel agent is down, or the address is out of date. On a network that is normal, and one silent address must not stop you from finding the other three. Write `discover(addresses)`. It tries each address, keeps the cards it gets, and skips an address whose `fetch_card` raises a `ConnectionError`.

```python starter
def discover(addresses):
    cards = []
    for address in addresses:
        try:
            cards.append(...)
        except ...:
            print("no answer from", address)
    return cards

cards = discover(ADDRESSES)
print([card["name"] for card in cards])
```

```python solution
def discover(addresses):
    cards = []
    for address in addresses:
        try:
            cards.append(fetch_card(address))
        except ConnectionError:
            print("no answer from", address)
    return cards

cards = discover(ADDRESSES)
print([card["name"] for card in cards])
```

```python check
_need("discover", "cards", "fetch_card")
assert callable(discover), "`discover` should be a function: `def discover(addresses):`."
_served = lambda _list: [json.loads(PAGES[_a + WELL_KNOWN]) for _a in _list if _a + WELL_KNOWN in PAGES]
try:
    _d = discover(ADDRESSES)
except Exception as _e:
    _d = _e
assert not isinstance(_d, ConnectionError), "`discover` stopped at the address that does not answer. Catch that error and go on: `except ConnectionError:`."
assert not isinstance(_d, Exception), f"`discover` stopped with an error: {_d!r}."
assert isinstance(_d, list) and all(isinstance(_c, dict) for _c in _d), "`discover` should return a list of cards. Add each one with `cards.append(fetch_card(address))`."
assert len(_d) == 3, f"`discover(ADDRESSES)` should find 3 cards, one for each address that answers, not {len(_d)}."
assert _d == _served(ADDRESSES), "The cards should be the ones served at the addresses, in the order of the list: `cards.append(fetch_card(address))`."
try:
    _d = discover([HOTELS, PACKING, "https://nobody.trips.example"])
    _n = discover([HOTELS])
except Exception as _e:
    _d = _n = _e
assert not isinstance(_d, Exception), f"`discover` should skip every address that does not answer, wherever it is in the list. It stopped with {_d!r}."
assert _d == _served([PACKING]) and _n == [], "`discover` should work for any list of addresses: `discover([HOTELS, PACKING])` finds one card, `discover([HOTELS])` finds none."
assert cards == _served(ADDRESSES), "Keep the starter's line `cards = discover(ADDRESSES)`."
```

- hint: Under `try:`, fetch the card of `address` and append it. The error to catch is the one `http_get` raises.
- hint: `cards.append(fetch_card(address))` and `except ConnectionError:`

> success: Three cards from four addresses. The hotel agent did not answer, your program said so and went on. That habit matters more with every agent you add: the more services you depend on, the more likely one of them is down at any moment.

## step: find-by-skill

With the cards in hand you can ask who is able to do a job. The simplest way to match is by tag: an agent fits when one of its skills carries the tag.

Write `agents_with(cards, tag)`, which returns the cards of the agents that have a skill with that tag. An agent has a list of skills, and each skill has a list of tags, so there are two loops. `"food" in ["food", "city"]` is `True`.

The destination expert has two skills, and both carry the tag `"city"`. The `break` in the starter leaves the inner loop at the first skill that fits, so that the agent is listed once.

```python starter
def agents_with(cards, tag):
    found = []
    for card in cards:
        for skill in card["skills"]:
            if ...:
                found.append(card)
                break
    return found

for tag in ["weather", "city", "clothes", "hotels"]:
    print(tag, "->", [card["name"] for card in agents_with(cards, tag)])
```

```python solution
def agents_with(cards, tag):
    found = []
    for card in cards:
        for skill in card["skills"]:
            if tag in skill["tags"]:
                found.append(card)
                break
    return found

for tag in ["weather", "city", "clothes", "hotels"]:
    print(tag, "->", [card["name"] for card in agents_with(cards, tag)])
```

```python check
_need("agents_with")
assert callable(agents_with), "`agents_with` should be a function: `def agents_with(cards, tag):`."
_cards = [json.loads(_t) for _t in PAGES.values()]
def _names(_tag, _list=_cards):
    try:
        _found = agents_with(_list, _tag)
        return [_c["name"] for _c in _found]
    except Exception as _e:
        return repr(_e)
assert _names("clothes") == ["Packing adviser"], f"`agents_with(cards, \"clothes\")` should give the packing adviser, whose skill has that tag. It gave {_names('clothes')}. The test is `if tag in skill[\"tags\"]:`."
assert _names("food") == ["Destination expert"], f"The tag `\"food\"` is on the destination expert's second skill, so look at every skill, not only the first. Got {_names('food')}."
assert _names("hotels") == [], f"No agent has a skill with the tag `\"hotels\"`, so the result should be an empty list, not {_names('hotels')}."
assert _names("forecast") == ["Weather agent"], f"Match on the tags only. The packing adviser's description has the word \"forecast\" in it, but none of its skills has that tag. Got {_names('forecast')}."
assert _names("city") == ["Destination expert"], f"Both skills of the destination expert have the tag `\"city\"`, and the agent should be listed once. Keep the `break` of the starter. Got {_names('city')}."
_extra = _cards + [{"name": "Rail agent", "skills": [{"id": "trains", "tags": ["rail"]}, {"id": "night-trains", "tags": ["rail", "city"]}]}]
assert _names("city", _extra) == ["Destination expert", "Rail agent"], f"`agents_with` should work for any list of cards. With a rail agent added, the tag `\"city\"` should give two agents, not {_names('city', _extra)}."
```

- hint: Inside the loops, `skill["tags"]` is the list of tags of one skill. Ask whether `tag` is in it.
- hint: `if tag in skill["tags"]:`

> success: `weather` gives the weather agent, `city` the destination expert (once, though two of its skills fit), `clothes` the packing adviser, and `hotels` nobody. You chose agents by what they say they can do, without a line of code that names one of them.

## step: what-and-where

Read a card once more and look at what is **not** in it: which language model the agent uses, its system message, its tools, the programming language it is written in. A card says what an agent offers and how to reach it. It does not say how the agent works inside. The weather team can change all of that tomorrow, and as long as the card stays true, no client has to know.

So everything a client needs fits in a small table: for each skill, the address to send the work to. Write `directory(cards)`, which returns a dictionary from each skill's id to the `url` of the agent that offers it.

```python starter
def directory(cards):
    where = {}
    for card in cards:
        for skill in card["skills"]:
            where[...] = ...
    return where

where = directory(cards)
for skill_id, url in where.items():
    print(f"{skill_id:<14}{url}")
```

```python solution
def directory(cards):
    where = {}
    for card in cards:
        for skill in card["skills"]:
            where[skill["id"]] = card["url"]
    return where

where = directory(cards)
for skill_id, url in where.items():
    print(f"{skill_id:<14}{url}")
```

```python check
_need("directory", "where")
assert callable(directory), "`directory` should be a function: `def directory(cards):`."
_cards = [json.loads(_t) for _t in PAGES.values()]
try:
    _w = directory(_cards)
except Exception as _e:
    _w = _e
assert not isinstance(_w, Exception), f"`directory` stopped with an error: {_w!r}."
assert isinstance(_w, dict), "`directory` should return the dictionary `where`. Keep `return where` from the starter."
assert set(_w) == {"forecast", "sights", "local-food", "packing-list"}, f"The keys should be the ids of the four skills: `where[skill[\"id\"]] = ...`. The keys are {sorted(map(str, _w))}."
assert _w["forecast"] == WEATHER and _w["packing-list"] == PACKING, "Each value should be the address of the agent that offers the skill: `where[skill[\"id\"]] = card[\"url\"]`."
assert _w["sights"] == GUIDE and _w["local-food"] == GUIDE, "Both skills of the destination expert should point to its address: `where[skill[\"id\"]] = card[\"url\"]`."
_one = directory([{"name": "Rail agent", "url": "https://rail.trips.example", "skills": [{"id": "trains", "tags": ["rail"]}]}])
assert _one == {"trains": "https://rail.trips.example"}, "`directory` should work for any list of cards, not only for the three of this lesson."
assert where == _w, "Keep the starter's line `where = directory(cards)`."
```

- hint: The key is the id of the skill. The value is the address of the card the skill belongs to.
- hint: `where[skill["id"]] = card["url"]`

> success: Four skills at three addresses. That table is all your program knows about the three agents, and all it needs to know. If two agents offered a skill with the same id, the table would keep only the last one. Choosing between agents takes more than a lookup, and a later lesson hands that choice to a model.

## recap

You built the first part of a system in which agents find each other:

```python
WELL_KNOWN = "/.well-known/agent-card.json"

def fetch_card(address):
    text = http_get(address + WELL_KNOWN)
    return json.loads(text)

def discover(addresses):
    cards = []
    for address in addresses:
        try:
            cards.append(fetch_card(address))
        except ConnectionError:
            print("no answer from", address)
    return cards

def agents_with(cards, tag):
    found = []
    for card in cards:
        for skill in card["skills"]:
            if tag in skill["tags"]:
                found.append(card)
                break
    return found

def directory(cards):
    where = {}
    for card in cards:
        for skill in card["skills"]:
            where[skill["id"]] = card["url"]
    return where
```

An **Agent Card** is a JSON document with an agent's name, description, address, capabilities and skills, served at `/.well-known/agent-card.json` under the agent's address. **Discovery** is fetching the cards from a list of addresses and going on when one does not answer. A card describes what an agent offers and how to reach it, not how it works inside.

In a real system `http_get` is an HTTP request, and the rest is as you wrote it. Real cards have more fields than the ones here, for example the kinds of content an agent accepts and returns, and how a client has to prove who it is. And a card is a claim, written by the agent's owner. It says what the agent is meant to do. It does not prove that the agent does it well, so a careful client tests an agent before it relies on it.

A2A is one of two protocols you will hear named together. MCP, the Model Context Protocol, was introduced by Anthropic in 2024 and connects one agent to tools and data sources. A2A connects agents to other agents. They complement each other: an agent can use MCP for its own tools and A2A to work with other agents.

Next: tasks and messages, where you send one of these agents a question and get its answer back.
