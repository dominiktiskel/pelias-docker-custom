/**
 * How a street name sounds, for the search of misheard names (fuzzy=1 in the API).
 *
 * Every language is a subfield of address_parts.street with an analyzer of its own: address_parts.street.sound_pl.
 * The analyzer writes sounds that are easily taken for each other with one letter (sz, s and ż as s, b and p as p)
 * and cuts the name into pieces of two and three letters. A name that shares many pieces with the searched one is a
 * candidate. The API only collects candidates here and compares the names itself (helper/sound in the API), so the
 * rules below may be coarse, and a change of the comparison needs no new import.
 *
 * An address in another script leaves the field empty.
 *
 * To add a language: a list of rules here, and its sounds in the API.
 */
const _ = require('lodash');

const LANGUAGES = {
  // order matters: "rz" before "z", "ch" before "h"
  pl: [
    ['other_script', '\\p{IsCyrillic}+', ' '],
    ['s', 'rz|sz|sch|ż|ź|ś', 's'],
    ['c', 'cz|dz|dź|dż|ć', 'c'],
    ['h', 'ch', 'h'],
    ['nasal', '([ąę])(?=\\p{L})', '$1n'],
    ['u', 'ó|oo|ou', 'u'],
    ['f', 'ph|w|v', 'f'],
    ['ks', 'x', 'ks'],
    ['t', 'th', 't'],
    ['z', 'z', 's'],
    ['p', 'b', 'p'],
    ['d', 'd', 't'],
    ['k', 'g|ck|q', 'k'],
    ['i', '[yj]', 'i'],
    ['n', 'm', 'n'],
    ['double', '(\\p{L})\\1+', '$1']
  ],
  // the letters only Russian has are read too
  uk: [
    ['other_script', '\\p{IsLatin}+', ' '],
    ['soft', '[ʼьъ]', ''],
    ['shch', 'щ', 'шч'],
    ['ts', 'дз|дж|ч', 'ц'],
    ['s', '[зжш]', 'с'],
    ['i', '[иїый]', 'і'],
    ['e', '[єэё]', 'е'],
    ['a', 'я', 'а'],
    ['u', 'ю', 'у'],
    ['k', '[ґгх]', 'к'],
    ['p', 'б', 'п'],
    ['t', 'д', 'т'],
    ['f', 'в', 'ф'],
    ['n', 'м', 'н'],
    ['double', '(\\p{L})\\1+', '$1']
  ]
};

function addAnalysis(settings) {
  const analysis = { analyzer: {}, char_filter: {}, tokenizer: {} };
  analysis.char_filter.sound_lowercase = { type: 'icu_normalizer', name: 'nfkc_cf', mode: 'compose' };
  analysis.tokenizer.sound_pieces = { type: 'ngram', min_gram: 2, max_gram: 3, token_chars: ['letter', 'digit'] };

  _.each(LANGUAGES, (rules, language) => {
    const filters = rules.map(([name, pattern, replacement]) => {
      analysis.char_filter[`sound_${language}_${name}`] = { type: 'pattern_replace', pattern, replacement };
      return `sound_${language}_${name}`;
    });
    analysis.analyzer[`peliasSound_${language}`] = {
      type: 'custom',
      char_filter: ['punctuation', 'sound_lowercase', ...filters],
      tokenizer: 'sound_pieces',
      filter: ['icu_folding', 'unique']
    };
  });
  return _.merge({}, settings, { analysis });
}

function addFields(mapping) {
  const fields = _.mapValues(_.mapKeys(LANGUAGES, (_rules, language) => `sound_${language}`), (_rules, name) => ({
    type: 'text',
    analyzer: name.replace('sound_', 'peliasSound_'),
    // only "has this piece" is needed: no positions, no counts, no lengths
    index_options: 'docs',
    norms: false
  }));
  return _.merge({}, mapping, { properties: { address_parts: { properties: { street: { fields } } } } });
}

module.exports = { addAnalysis, addFields };
