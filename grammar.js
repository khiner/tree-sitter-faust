const PREC = {
  // Function
  ACCESS: 31,
  FUNCTION_CALL: 30,
  UNARY: 29,
  // Infix
  DELAY: 24,
  EXPONENTIATION: 23,
  MULTIPLICATION: 22,
  BITWISE: 22,
  BITWISE_OR: 21,
  ADDITION: 21,
  COMPARISON: 20,
  // Binary compositions
  RECURSIVE: 13,
  PAR: 12,
  SEQ: 11,
  SPLIT: 10,
  MERGE: 10,
};

const sepBy = (sep, rule) => seq(rule, repeat(seq(sep, rule)));

const define_binary_comp = (op, precedence, assoc, field_rule) => $ =>
  prec[assoc](precedence, seq(field('left', field_rule($)), op, field('right', field_rule($))));
const define_infix = ($, symbol, precedence, assoc = 'left') =>
  prec[assoc](precedence, seq(field('left', $._infix_expression), field('operator', symbol), field('right', $._infix_expression)));

const id = /_*[a-zA-Z][_a-zA-Z0-9]*/;
const fstring = /<[a-zA-Z]*(\.[a-zA-Z])?>/;

// Faust lexer keywords
const keywords = [
  'with letrec where import declare case environment component library waveform route',
  'singleprecision doubleprecision quadprecision fixedpointprecision',
  'par seq sum prod inputs outputs ffunction fconstant fvariable int float any',
  'button checkbox vslider hslider nentry vgroup hgroup tgroup vbargraph hbargraph soundfile',
  'mem prefix xor attach enable control rdtable rwtable select2 select3',
  'acos asin atan atan2 cos sin tan exp log log10 pow sqrt abs min max',
  'fmod remainder floor ceil rint round assertbounds lowest highest minput',
].flatMap(line => line.split(' '));

export default grammar({
  name: 'faust',
  extras: $ => [$.comment, /[ \t\n\r]/],
  word: $ => $.identifier,
  reserved: {
    global: _ => keywords,
  },
  rules: {
    program: $ => repeat(choice($.comment, $._statement)),

    _statement: $ => choice($.file_import, $._definition, $._metadata_definition, $.documentation, $._unused_keyword),

    _definition: $ => seq(choice($.definition, $.function_definition), ';'),
    definition: $ => seq(optional($.variants), field('variable', $.identifier), $._def, field('value', $._expression)),
    function_definition: $ =>
      seq(optional($.variants), field('name', $.identifier), '(', $.arguments, ')', $._def, field('value', $._expression)),

    _metadata_definition: $ => seq(choice($.global_metadata, $.function_metadata), ';'),
    global_metadata: $ => seq(optional($.variants), 'declare', field('key', $.identifier), field('value', $.string)),
    function_metadata: $ =>
      seq(optional($.variants), 'declare', field('function_name', $.identifier), field('key', $.identifier), field('value', $.string)),

    file_import: $ => seq(optional($.variants), 'import', '(', field('filename', $.string), ')', ';'),

    _expression: $ => choice($.with_environment, $.letrec_environment, $._binary_composition, $._infix_expression),
    _infix_expression: $ =>
      choice(
        $.infix,
        $.prefix,
        $.partial,
        $.prim1,
        $.prim2,
        $.prim3,
        $.prim4,
        $.prim5,
        $.function_call,
        $.modifier,
        $.access,
        $.substitution,
        $._primitive,
        $._long_token_after_operand
      ),

    infix: $ =>
      choice(
        define_infix($, $.delay, PREC.DELAY),
        define_infix($, $.pow, PREC.EXPONENTIATION),
        define_infix($, choice($.mult, $.div, $.mod), PREC.MULTIPLICATION),
        define_infix($, choice($.add, $.sub), PREC.ADDITION),
        define_infix($, choice($.and, $.xor, $.lshift, $.rshift), PREC.BITWISE),
        define_infix($, $.or, PREC.BITWISE_OR),
        define_infix($, choice($.lt, $.le, $.gt, $.ge, $.eq, $.neq), PREC.COMPARISON)
      ),

    unary_number: $ => prec(PREC.UNARY, seq(field('operator', choice('-', '+')), field('operand', $._number))),

    // Unary function call on an infix operator primitive
    partial: $ => prec(PREC.FUNCTION_CALL, seq(field('operator', $._infix), '(', field('operand', $._argument), ')')),
    // Binary function call on an infix operator primitive
    prefix: $ =>
      prec(PREC.FUNCTION_CALL, seq(field('operator', $._infix), '(', field('left', $._argument), ',', field('right', $._argument), ')')),

    /* Unary/binary/ternary/... function call on a non-infix primitive */
    prim1: $ => prec(PREC.FUNCTION_CALL, seq(field('primitive', $._prim1), '(', field('argument', $._argument), ')')),
    prim2: $ => prec(PREC.FUNCTION_CALL, seq(field('primitive', $._prim2), '(', $.arguments, ')')),
    prim3: $ => prec(PREC.FUNCTION_CALL, seq(field('primitive', $._prim3), '(', $.arguments, ')')),
    prim4: $ => prec(PREC.FUNCTION_CALL, seq(field('primitive', 'select3'), '(', $.arguments, ')')),
    prim5: $ => prec(PREC.FUNCTION_CALL, seq(field('primitive', 'rwtable'), '(', $.arguments, ')')),
    // Any other function call, including `+(1, 2, 3)` and `sin(1, 2)`
    function_call: $ =>
      prec(PREC.FUNCTION_CALL, seq(field('callee', choice($._infix_expression, $._infix, $._prim1)), '(', $.arguments, ')')),
    modifier: $ => prec(PREC.ACCESS, seq(field('operand', $._infix_expression), field('operator', $._modifier))),
    access: $ => prec(PREC.ACCESS, seq(field('environment', $._infix_expression), '.', field('definition', $.identifier))),

    /*** Primitives ***/

    _primitive: $ =>
      choice(
        $._number,
        $.unary_number,
        $.wire,
        $.cut,
        $.mem,
        $._infix,
        $._prim1,
        $._prim2,
        $._prim3,
        'select3',
        'rwtable',
        $.negate_id,
        $.identifier,
        seq('(', $._expression, ')'),
        seq('environment', $.environment),
        $.lambda,
        $.iteration,
        $.modulation,
        $.pattern,
        $.ffunction,
        $.fconst,
        $.fvariable,
        $.component,
        $.library,
        $.waveform,
        $.route,
        $.button,
        $.checkbox,
        $.numeric_widget, // vslider, hslider, nentry
        $.bargraph, // vbargraph, hbargraph
        $.group, // vgroup, hgroup, tgroup
        $.soundfile,
        $.inputs,
        $.outputs,
        $._long_token_as_operand
      ),

    lambda: $ => seq('\\', '(', $.parameters, ')', '.', '(', field('value', $._expression), ')'),

    // Precedence over the arrow in `_long_token_after_operand`
    modulation: $ => seq('[', $.modulators, token(prec(1, '->')), field('expression', $._expression), ']'),
    modulators: $ => sepBy(',', $.modulator),
    modulator: $ => choice(field('name', $.string), seq(field('name', $.string), ':', field('value', $._argument))),

    parameters: $ => sepBy(',', $.identifier),
    arguments: $ => sepBy(',', $._argument),
    // An expression without top-level `,`, `with` or `letrec`
    _argument: $ =>
      choice(
        alias($.sequential_arg, $.sequential),
        alias($.split_arg, $.split),
        alias($.merge_arg, $.merge),
        alias($.recursive_arg, $.recursive),
        $._infix_expression
      ),

    pattern: $ => seq('case', '{', $.rules, '}'),
    rules: $ => repeat1($.rule),
    rule: $ => seq('(', $.arguments, ')', '=>', field('expression', $._expression), ';'),

    recursive_arg: define_binary_comp('~', PREC.RECURSIVE, 'left', $ => $._argument),
    sequential_arg: define_binary_comp(':', PREC.SEQ, 'right', $ => $._argument),
    split_arg: define_binary_comp('<:', PREC.SPLIT, 'right', $ => $._argument),
    merge_arg: define_binary_comp(choice(':>', '+>'), PREC.MERGE, 'right', $ => $._argument),

    iteration: $ =>
      seq(
        field('type', choice($.par, $.seq, $.sum, $.prod)),
        '(',
        field('current_iter', $.identifier),
        ',',
        field('num_iters', $._argument),
        ',',
        field('expression', $._expression),
        ')'
      ),
    par: _ => 'par',
    seq: _ => 'seq',
    sum: _ => 'sum',
    prod: _ => 'prod',

    // A `with` block contains only definitions
    with_environment: $ =>
      prec.left(seq(field('expression', $._expression), 'with', field('local_environment', alias($._definitions, $.environment)))),
    _definitions: $ => seq('{', repeat($._definition), '}'),
    environment: $ => seq('{', repeat($._statement), '}'),

    letrec_environment: $ => prec.left(seq(field('expression', $._expression), 'letrec', field('local_environment', $.rec_environment))),
    rec_environment: $ => seq('{', repeat($.recinition), optional(seq('where', repeat($._definition))), '}'),
    recinition: $ => seq(seq("'", field('name', $.identifier)), $._def, field('expression', $._expression), ';'),

    substitution: $ => prec(PREC.ACCESS, seq(field('expression', $._infix_expression), $.substitutions)),
    substitutions: $ => seq('[', repeat($._definition), ']'),

    /* Foreign functions/variables */
    ffunction: $ => seq('ffunction', '(', $.signature, ',', $._include_file, ',', field('library_file', $.string), ')'),
    fconst: $ => seq('fconstant', '(', $._type, field('name', $.identifier), ',', $._include_file, ')'),
    fvariable: $ => seq('fvariable', '(', $._type, field('name', $.identifier), ',', $._include_file, ')'),

    signature: $ => seq($._type, $.function_names, '(', optional($.parameter_types), ')'),
    parameter_types: $ => sepBy(',', choice($.int_type, $.float_type, $.any_type)),
    _include_file: $ => choice(field('include_file', choice($.fstring, $.string)), $._long_token_as_include_file),
    function_names: $ =>
      seq(
        $._function_name,
        optional(seq('|', $._function_name)),
        optional(seq('|', $._function_name)),
        optional(seq('|', $._function_name))
      ),
    _function_name: $ => alias($.identifier, $.function_name),
    _type: $ => field('type', choice($.int_type, $.float_type)),

    waveform: $ => seq('waveform', '{', $.values, '}'),
    values: $ => sepBy(',', choice($._number, $.unary_number)),

    route: $ =>
      seq(
        'route',
        '(',
        field('num_inputs', $._argument),
        ',',
        field('num_outputs', $._argument),
        optional(seq(',', field('expression', $._expression))),
        ')'
      ),

    button: $ => seq('button', '(', field('label', $.string), ')'),
    checkbox: $ => seq('checkbox', '(', field('label', $.string), ')'),
    numeric_widget: $ =>
      seq(
        field('type', choice($.vslider_type, $.hslider_type, $.nentry_type)),
        '(',
        field('label', $.string),
        ',',
        field('init', $._argument),
        ',',
        field('min', $._argument),
        ',',
        field('max', $._argument),
        ',',
        field('step', $._argument),
        ')'
      ),
    bargraph: $ =>
      seq(
        field('type', choice($.vbargraph_type, $.hbargraph_type)),
        '(',
        field('label', $.string),
        ',',
        field('min', $._argument),
        ',',
        field('max', $._argument),
        ')'
      ),
    group: $ =>
      seq(
        field('type', choice($.vgroup_type, $.hgroup_type, $.tgroup_type)),
        '(',
        field('label', $.string),
        ',',
        field('expression', $._expression),
        ')'
      ),
    soundfile: $ => seq('soundfile', '(', field('filename', $.string), ',', field('num_channels', $._argument), ')'),

    // finputs         : INPUTS LPAR expression RPAR { $$ = boxInputs($3); }
    //         ;
    // foutputs        : OUTPUTS LPAR expression RPAR { $$ = boxOutputs($3); }
    //         ;
    inputs: $ => seq('inputs', '(', field('expression', $._expression), ')'),
    outputs: $ => seq('outputs', '(', field('expression', $._expression), ')'),

    // Infix operators are built-in binary primitives that can be used in infix notation.
    // https://faustdoc.grame.fr/manual/syntax/#infix-operators
    _infix: $ =>
      choice(
        $.add,
        $.sub,
        $.mult,
        $.div,
        $.mod,
        $.pow,
        $.or,
        $.and,
        $.xor,
        $.lshift,
        $.rshift,
        $.lt,
        $.le,
        $.gt,
        $.ge,
        $.eq,
        $.neq,
        $.delay
      ),

    // Unary primitive
    _prim1: $ =>
      choice(
        // Math
        'exp',
        'log',
        'log10',
        'sqrt',
        'abs',
        'floor',
        'ceil',
        'rint',
        'round',
        // Trig
        'cos',
        'sin',
        'tan',
        'acos',
        'asin',
        'atan',
        // Type casting
        'int',
        'float',

        'lowest',
        'highest'
      ),
    // (Non-infix) binary primitive
    _prim2: $ =>
      choice(
        // Math
        'pow',
        'min',
        'max',
        'fmod',
        'remainder',
        // Trig
        'atan2',
        // Special
        'prefix',
        'attach',
        'enable',
        'control'
      ),
    _prim3: $ => choice('rdtable', 'select2', 'assertbounds'),

    /** Modifiers **/
    _modifier: $ => choice($.one_sample_delay),
    one_sample_delay: _ => prec(PREC.UNARY, "'"),

    /** Infix (binary) primitives **/
    // Math
    add: _ => '+',
    sub: _ => '-',
    mult: _ => '*',
    div: _ => '/',
    mod: _ => '%',
    pow: _ => '^',
    // Bitwise
    or: _ => '|',
    and: _ => '&',
    xor: _ => 'xor',
    lshift: _ => '<<',
    rshift: _ => '>>',
    // Comparison
    lt: _ => '<',
    le: _ => '<=',
    gt: _ => '>',
    ge: _ => '>=',
    eq: _ => '==',
    neq: _ => '!=',
    // Special
    delay: _ => '@',

    /* Other primitives */
    wire: _ => '_',
    cut: _ => '!',
    mem: _ => 'mem',

    component: $ => seq('component', '(', field('filename', $.string), ')'),
    library: $ => seq('library', '(', field('filename', $.string), ')'),

    _number: $ => choice($.int, $.real),
    int: _ => /[0-9]+/,
    real: _ => /[0-9]+(f|e[-+]?[0-9]+f?)|([0-9]+\.[0-9]*|\.[0-9]+)(e[-+]?[0-9]+)?f?/,

    documentation: $ => seq(optional($.variants), '<mdoc>', repeat($._doc_content), '</mdoc>'),
    _doc_content: $ => choice($._doc_text, $.doc_metadata, $.doc_equation, $.doc_diagram, $.doc_listing, $.doc_notice),
    doc_metadata: $ => seq('<metadata>', field('key', $.identifier), '</metadata>'),
    doc_equation: $ => seq('<equation>', field('expression', $._expression), '</equation>'),
    doc_diagram: $ => seq('<diagram>', field('expression', $._expression), '</diagram>'),
    doc_listing: $ => seq('<listing', repeat(choice($.doc_attribute, $._lst_skip)), alias($._lst_end, '/>')),
    doc_notice: _ => token(choice('<notice/>', '<notice />')),
    doc_attribute: $ =>
      seq(alias($._lst_key, $.key), repeat($._lst_skip), alias($._lst_eq, '='), repeat($._lst_skip), alias($._doc_attribute_value, $.value)),
    _doc_attribute_value: $ =>
      seq(
        alias($._lst_quote, '"'),
        repeat($._lst_skip),
        choice(alias($._lst_true, 'true'), alias($._lst_false, 'false')),
        repeat($._lst_skip),
        alias($._lst_quote, '"'),
      ),
    // Upstream's lexer skips every other character in a listing tag, comments included.
    // A listing token out of place is lexed as that token, so the tag is an error.
    _lst_skip: $ =>
      choice(
        token(prec(1, /[^ \t\n\r]/)),
        seq(choice($._lst_key, $._lst_eq, $._lst_quote, $._lst_true, $._lst_false), $._never),
      ),
    _lst_key: _ => token(prec(2, /dependencies|mdoctags|distributed/)),
    _lst_true: _ => token(prec(2, /true/)),
    _lst_false: _ => token(prec(2, /false/)),
    _lst_eq: _ => token(prec(2, /=/)),
    _lst_quote: _ => token(prec(2, /"/)),
    _lst_end: _ => token(prec(2, /\/>/)),
    // Free text, including `//`, `/*` and any `<` outside a tag
    _doc_text: _ => choice(token(prec(1, /[^<]+/)), /</),

    _binary_composition: $ => choice($.recursive, $.sequential, $.split, $.merge, $.parallel),
    recursive: define_binary_comp('~', PREC.RECURSIVE, 'left', $ => $._expression),
    sequential: define_binary_comp(':', PREC.SEQ, 'right', $ => $._expression),
    split: define_binary_comp('<:', PREC.SPLIT, 'right', $ => $._expression),
    merge: define_binary_comp(choice(':>','+>'), PREC.MERGE, 'right', $ => $._expression),
    parallel: define_binary_comp(',', PREC.PAR, 'right', $ => $._expression),

    variants: $ => repeat1($._variant),
    _variant: $ => choice($.single_precision, $.double_precision, $.quad_precision, $.fixed_point_precision),
    single_precision: _ => 'singleprecision',
    double_precision: _ => 'doubleprecision',
    quad_precision: _ => 'quadprecision',
    fixed_point_precision: _ => 'fixedpointprecision',

    int_type: _ => 'int',
    float_type: _ => 'float',
    any_type: _ => 'any',

    vslider_type: _ => 'vslider',
    hslider_type: _ => 'hslider',
    nentry_type: _ => 'nentry',

    vbargraph_type: _ => 'vbargraph',
    hbargraph_type: _ => 'hbargraph',

    vgroup_type: _ => 'vgroup',
    hgroup_type: _ => 'hgroup',
    tgroup_type: _ => 'tgroup',

    // No escape sequences, backslash or `*/`
    string: _ => /"([^"\\*]|\*+[^"\\*\/])*\**"/,
    fstring: _ => fstring,

    // A possibly qualified name as one token
    identifier: _ => token(seq(optional('::'), id, repeat(seq('::', id)))),
    // Precedence over `-` followed by the identifier in `_long_token_after_operand`
    negate_id: $ => prec(PREC.UNARY, seq('-', $.identifier)),

    /*** Longest match ***/

    // The Faust lexer returns the longest matching token in any parser state.
    // Tree-sitter lexes only the tokens valid in the current state and would split it into shorter tokens.
    // Each rule makes a long token valid in one position, followed by `_never`, so the input is an error as it is upstream.

    // `(+>_)`, `<.h>(1)`, `</diagram> a > b`. With the trailing identifier, node-types.json is unchanged.
    _long_token_as_operand: $ =>
      seq(token(choice('<:', '+>', '->', '</equation>', '</diagram>', '</metadata>', fstring)), $._never, $.identifier),
    // `a->(b)`, `a<b>c`, `a xorb`
    _long_token_after_operand: $ =>
      prec(-1, seq($._infix_expression, choice(token(choice('->', fstring)), $.identifier), $._never)),
    // `<mdoc>` as an include file
    _long_token_as_include_file: $ => seq(token(prec(1, /<mdoc>/)), $._never, field('include_file', $.string)),
    // `x=>(1);`
    _def: $ => choice('=', seq('=>', $._never)),
    // `minput` is a keyword in no syntax rule. A reserved word must be reachable in the grammar.
    _unused_keyword: $ => seq('minput', $._never),

    // `_nothing` matches nothing. Error recovery can insert one missing token, so two are required.
    _never: $ => seq($._nothing, $._nothing),
    _nothing: _ => /[^\s\S]/,

    // An unclosed block comment extends to the end of the file
    comment: _ => token(choice(seq('//', /[^\n\r]*/), seq('/*', /([^*]|\*+[^*\/])*/, choice(/\*+\//, /\**/)))),
  },
});
