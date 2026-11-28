# tree-sitter-faust

[Tree-sitter](https://tree-sitter.github.io/) grammar for the [Faust audio programming language](https://faustdoc.grame.fr/manual/syntax/).

The grammar follows the lexer and parser of Faust 2.95.4, and every Faust syntax feature should be supported.
If you encounter any errors parsing a valid Faust program, please file an issue and I'll fix it!
Also, please file an issue or pull request if you have any suggestions for improving the grammar.

The npm package is [here](https://www.npmjs.com/package/tree-sitter-faust).

## Python

```shell
pip install tree-sitter-faust[core]
```

```python
from tree_sitter import Language, Parser
from tree_sitter_faust import language

code = 'import("stdfaust.lib"); process = os.osc(440) * 0.5;'

parser = Parser(Language(language()))
tree = parser.parse(code.encode())
```

Bundled queries are also available as `HIGHLIGHTS_QUERY`, `INJECTIONS_QUERY`, and `LOCALS_QUERY`.

## Install `nvim-treesitter` language parser

The parser and queries are available as an [nvim-treesitter language](https://github.com/nvim-treesitter/nvim-treesitter/?tab=readme-ov-file#supported-languages).

Install with the `nvim` command:
```nvim
:TSInstall faust
```

## Commands

```shell
$ npm run build # generate and build
$ npm run generate # tree-sitter generate
$ npm test # tree-sitter test, then the Node binding test
$ npm run parse # tree-sitter parse
$ npm start # build the wasm parser and open the playground
```

See [tree-sitter's documentation](https://tree-sitter.github.io/tree-sitter/creating-parsers#tool-overview) for details on tree-sitter CLI commands.

## Resources

- [Faust syntax documentation](https://faustdoc.grame.fr/manual/syntax/)
- Faust Bison [parser](https://github.com/grame-cncm/faust/blob/master-dev/compiler/parser/faustparser.y) and Flex [lexer](https://github.com/grame-cncm/faust/blob/master-dev/compiler/parser/faustlexer.l) source
- [Faust box-tester](https://github.com/grame-cncm/faust/blob/master-dev/tools/benchmark/box-tester.cpp)
