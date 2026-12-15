# json-dotted-csv

[![make.fun · u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/huangwenlun1-cmyk/json-dotted-csv/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/huangwenlun1-cmyk/json-dotted-csv/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

Flattens a JSON array of nested objects into a CSV table whose columns are
the dotted key paths (`user.address.city`), sorted in JavaScript's default
UTF-16 order, with arrays kept as compact JSON cells and fields quoted only
when they contain a comma, a double quote, LF, or CR.

The implementation is built for speed: one `JSON.parse`, one flattening walk,
one emit pass. Each leaf's dotted column name is looked up in a
null-prototype dictionary (so `__proto__` and `constructor` keys are safe,
and a dotted key like `"a.b"` shares a column with the nested path
`a -> b`), and its cell is converted to final CSV text during the walk and
stored as flat index/text pairs in a single array for all rows. Numbers,
booleans and null skip quote-checking entirely; strings and arrays are
checked once. Rows that fill most columns are emitted through a reused
dense array joined with commas; sparse rows are sorted by column position
and stitched together with cached comma runs, which keeps wide,
mostly-empty tables cheap.

## Run it

Requires Node.js 22 (standard library only, no dependencies):

```sh
node main.ts
```

Each run reads the single `<id>.in` file in `/input` and writes
`/output/<id>.out`. For local runs, set `MAKEFUN_INPUT_DIR` and
`MAKEFUN_OUTPUT_DIR` to override those directories:

```sh
mkdir -p /tmp/in /tmp/out
printf '[{"id":1,"user":{"name":"Ada","age":30}}]' > /tmp/in/demo.in
MAKEFUN_INPUT_DIR=/tmp/in MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
cat /tmp/out/demo.out
```
