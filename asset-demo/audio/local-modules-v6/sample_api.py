"""Load TinySoundFont with postponed annotations on the system Python 3.9."""
import __future__
import importlib.util
import pathlib
import sys
import types

spec = importlib.util.find_spec('tinysoundfont')
package = types.ModuleType('tinysoundfont')
package.__path__ = [str(pathlib.Path(spec.origin).parent)]
sys.modules['tinysoundfont'] = package
module = types.ModuleType('tinysoundfont.synth')
module.__package__ = 'tinysoundfont'
sys.modules[module.__name__] = module
source = pathlib.Path(package.__path__[0], 'synth.py')
exec(compile(source.read_text(), str(source), 'exec',
             flags=__future__.annotations.compiler_flag), module.__dict__)
Synth = module.Synth
